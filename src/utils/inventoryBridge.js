/**
 * Bridge between Lalani ERP (port 47371) and Lalani Computers Inventory System (port 5001).
 * Handles JWT auth, live catalog reading, and automatic Purchase / Sales stock sync
 * for store-fort (Fort Store). Fails soft when the inventory server is offline so local
 * ERP saves are never blocked.
 */
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import express from 'express';
import { baseQty } from '../utils.js';
import { isTwoBPlaceholder } from './gstr2bBill.js';

const env = globalThis.process?.env || {};
let embeddedPort = 0;
export function setEmbeddedInventoryPort(port) {
  embeddedPort = Number(port) || 0;
}
const getExtApiBase = () => {
  if (env.LALANI_INVENTORY_API) return env.LALANI_INVENTORY_API.replace(/\/+$/, '');
  return `http://127.0.0.1:${embeddedPort || 47371}/inv-api`;
};
const EXT_UI_URL = (env.LALANI_INVENTORY_UI || '/inventory-ui/').replace(/\/+$/, '') + '/';
const EXT_EMAIL = env.LALANI_INVENTORY_EMAIL || 'admin@lalanicomputers.com';
const EXT_PASSWORD = env.LALANI_INVENTORY_PASSWORD || 'password123';
const EXT_LOCATION_ID = env.LALANI_INVENTORY_LOCATION || 'store-fort';
const EXT_ROOT = env.LALANI_INVENTORY_ROOT || 'D:\\rudra\\2026-50\\lalani-computers-full-system1\\lalani-computers';

let backendChild = null;
let uiStaticServer = null;

function isPortOpen(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const sock = net.createConnection({ port, host });
    const done = (ok) => {
      sock.removeAllListeners();
      sock.destroy();
      resolve(ok);
    };
    sock.setTimeout(400);
    sock.once('connect', () => done(true));
    sock.once('timeout', () => done(false));
    sock.once('error', () => done(false));
  });
}

/**
 * Embedded Inventory System runs inside server.js (/inv-api and /inventory-ui/).
 * Falls back to spawning external services only when explicitly configured via env.
 */
export async function ensureInventoryServices() {
  if (!env.LALANI_INVENTORY_API) return;
  try {
    const backendDir = path.join(EXT_ROOT, 'backend');
    const backendEntry = path.join(backendDir, 'src', 'server.js');
    if (!backendChild && fs.existsSync(backendEntry) && !(await isPortOpen(5001))) {
      const nodeBin = globalThis.process?.execPath || 'node';
      backendChild = spawn(nodeBin, ['src/server.js'], {
        cwd: backendDir,
        windowsHide: true,
        stdio: 'ignore',
      });
      backendChild.on('exit', () => { backendChild = null; });
      const stopChild = () => {
        if (backendChild && !backendChild.killed) {
          try { backendChild.kill(); } catch { /* ignore */ }
        }
      };
      globalThis.process?.once?.('exit', stopChild);
    }

    const distDir = path.join(EXT_ROOT, 'frontend', 'dist');
    const distIndex = path.join(distDir, 'index.html');
    if (!uiStaticServer && fs.existsSync(distIndex) && !(await isPortOpen(5175))) {
      const uiApp = express();
      uiApp.use(express.static(distDir));
      uiApp.use((_req, res) => res.sendFile(distIndex));
      uiStaticServer = uiApp.listen(5175, () => {
        console.log('  Inventory System UI available at http://localhost:5175');
      });
      uiStaticServer.on('error', () => { uiStaticServer = null; });
    }
  } catch { /* non-fatal if external repo is absent */ }
}

const BILL_STOCK_SIGN = {
  'tax-invoice': -1,
  'bill-of-supply': -1,
  composition: -1,
  'delivery-challan': -1,
  'credit-note': 1,
  quotation: 0,
  proforma: 0,
  'sales-order': 0,
};

let cachedToken = null;
let cachedAt = 0;
const TOKEN_TTL_MS = 6 * 60 * 60 * 1000;

const norm = (v) => String(v ?? '').trim().replace(/\s+/g, ' ').toLowerCase();

async function fetchJson(url, options = {}) {
  const signal = options.signal || AbortSignal.timeout(8000);
  const res = await fetch(url, { ...options, signal });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return { ok: res.ok, status: res.status, data };
}

async function getToken(forceRefresh = false) {
  if (!forceRefresh && cachedToken && Date.now() - cachedAt < TOKEN_TTL_MS) {
    return cachedToken;
  }
  const { ok, status, data } = await fetchJson(`${getExtApiBase()}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EXT_EMAIL, password: EXT_PASSWORD }),
  });
  if (!ok || !data?.token) {
    throw new Error(data?.error || `Inventory auth failed (${status})`);
  }
  cachedToken = data.token;
  cachedAt = Date.now();
  return cachedToken;
}

async function authedRequest(apiPath, options = {}) {
  let token = await getToken(false);
  const run = async (t) => fetchJson(`${getExtApiBase()}${apiPath}`, {
    ...options,
    headers: {
      ...(options.headers || {}),
      'Content-Type': 'application/json',
      Authorization: `Bearer ${t}`,
    },
  });
  let resp = await run(token);
  if (resp.status === 401) {
    token = await getToken(true);
    resp = await run(token);
  }
  return resp;
}

export async function getInventoryStatus() {
  try {
    const catalog = await getExternalCatalog();
    return {
      online: true,
      apiBase: getExtApiBase(),
      uiUrl: EXT_UI_URL,
      locationId: EXT_LOCATION_ID,
      productCount: catalog.length,
    };
  } catch (err) {
    return {
      online: false,
      apiBase: getExtApiBase(),
      uiUrl: EXT_UI_URL,
      locationId: EXT_LOCATION_ID,
      error: err?.message || 'Inventory service unreachable',
    };
  }
}

export async function getExternalCatalog() {
  const [prodRes, invRes] = await Promise.all([
    authedRequest('/products', { method: 'GET' }),
    authedRequest(`/inventory?locationId=${encodeURIComponent(EXT_LOCATION_ID)}`, { method: 'GET' }),
  ]);
  if (!prodRes.ok || !Array.isArray(prodRes.data)) {
    throw new Error(prodRes.data?.error || 'Could not fetch external products');
  }
  const invByProdId = new Map();
  if (invRes.ok && Array.isArray(invRes.data)) {
    for (const row of invRes.data) {
      const pid = String(row?.productId?._id || row?.productId || '');
      if (pid) invByProdId.set(pid, row);
    }
  }
  return prodRes.data.map((p) => {
    const idStr = String(p._id);
    const inv = invByProdId.get(idStr);
    const sellingPrice = Number(p.sellingPrice ?? p.costPrice ?? 0) || 0;
    const purchasePrice = Number(p.costPrice ?? 0) || 0;
    return {
      id: `ext_${idStr}`,
      extProductId: idStr,
      name: p.name,
      sku: p.sku || '',
      barcode: p.barcode || '',
      category: p.category || '',
      brand: p.brand || '',
      model: p.model || '',
      hsn: '',
      rate: sellingPrice,
      sellingPrice,
      purchasePrice,
      rentalPricePerMonth: Number(p.rentalPricePerMonth ?? 0) || 0,
      taxPercent: 18,
      unit: 'Nos',
      kind: 'goods',
      stock: Number(inv?.quantity ?? 0),
      rentalQuantity: Math.min(Number(inv?.quantity ?? 0), Number(inv?.rentalQuantity ?? 0)),
      saleQuantity: Math.max(0, Number(inv?.quantity ?? 0) - Math.min(Number(inv?.quantity ?? 0), Number(inv?.rentalQuantity ?? 0))),
      minStock: Number(inv?.minStock ?? p.reorderLevel ?? 5),
      supplierName: p.supplierName || '',
      description: p.description || '',
      fromInventorySystem: true,
    };
  });
}

function buildIndexes(catalog) {
  const byExtId = new Map();
  const byBarcode = new Map();
  const bySku = new Map();
  const byName = new Map();
  for (const p of catalog) {
    byExtId.set(String(p.extProductId), p);
    if (norm(p.barcode)) byBarcode.set(norm(p.barcode), p);
    if (norm(p.sku)) bySku.set(norm(p.sku), p);
    if (norm(p.name)) byName.set(norm(p.name), p);
  }
  return { byExtId, byBarcode, bySku, byName };
}

function resolveCatalogProduct(line, indexes, localProductsById) {
  if (!line) return null;
  const directExt = line.extProductId
    || (typeof line.productId === 'string' && line.productId.startsWith('ext_') ? line.productId.slice(4) : '');
  if (directExt && indexes.byExtId.has(String(directExt))) {
    return indexes.byExtId.get(String(directExt));
  }
  const localProd = line.productId && localProductsById?.get(line.productId);
  if (localProd?.extProductId && indexes.byExtId.has(String(localProd.extProductId))) {
    return indexes.byExtId.get(String(localProd.extProductId));
  }
  const barcodeKey = norm(line.barcode || localProd?.barcode);
  if (barcodeKey && indexes.byBarcode.has(barcodeKey)) {
    return indexes.byBarcode.get(barcodeKey);
  }
  const skuKey = norm(line.sku || localProd?.sku);
  if (skuKey && indexes.bySku.has(skuKey)) {
    return indexes.bySku.get(skuKey);
  }
  const nameKey = norm(line.name || localProd?.name);
  if (nameKey && indexes.byName.has(nameKey)) {
    return indexes.byName.get(nameKey);
  }
  return null;
}

async function ensureProductInInventory(line, supplierName, indexes) {
  const rawName = String(line?.name || '').trim().replace(/\s+/g, ' ');
  if (!rawName || rawName.length < 2) return null;
  const cost = Math.max(0, Number(line.rate) || Number(line.purchasePrice) || 0);
  const mrp = Number(line.mrp) || Number(line.sellingPrice) || 0;
  const selling = Math.max(0, mrp > 0 ? mrp : Math.round(cost * 1.15));
  const payload = {
    name: rawName,
    category: String(line.category || 'Hardware').trim() || 'Hardware',
    brand: String(line.brand || 'Lalani').trim() || 'Lalani',
    model: String(line.model || line.hsn || rawName).trim().slice(0, 48) || 'Standard',
    costPrice: cost,
    sellingPrice: selling,
    reorderLevel: 5,
    supplierName: String(supplierName || '').trim(),
    description: line.description || 'Added automatically from Lalani ERP Purchase Bill',
    ...(String(line.barcode || '').trim() ? { barcode: String(line.barcode).trim() } : {}),
    ...(String(line.sku || '').trim() ? { sku: String(line.sku).trim() } : {}),
  };
  const created = await authedRequest('/products', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  if (!created.ok || !created.data?._id) {
    return null;
  }
  const mapped = {
    id: `ext_${created.data._id}`,
    extProductId: String(created.data._id),
    name: created.data.name,
    sku: created.data.sku || '',
    barcode: created.data.barcode || '',
    stock: 0,
  };
  indexes.byExtId.set(mapped.extProductId, mapped);
  if (norm(mapped.name)) indexes.byName.set(norm(mapped.name), mapped);
  if (norm(mapped.barcode)) indexes.byBarcode.set(norm(mapped.barcode), mapped);
  if (norm(mapped.sku)) indexes.bySku.set(norm(mapped.sku), mapped);
  return { mapped, created: true };
}

async function adjustInventoryStock(extProductId, delta, reason) {
  const rounded = Math.round(delta);
  if (!rounded) return null;
  const movementType = rounded > 0 ? 'IN' : 'OUT';
  const quantity = Math.abs(rounded);
  const resp = await authedRequest('/inventory/adjust', {
    method: 'POST',
    body: JSON.stringify({
      productId: extProductId,
      locationId: EXT_LOCATION_ID,
      quantity,
      movementType,
      reason,
    }),
  });
  if (!resp.ok) {
    throw new Error(resp.data?.error || `Inventory adjust failed (${resp.status})`);
  }
  return {
    extProductId,
    movementType,
    quantity,
    newStock: resp.data?.quantity,
  };
}

async function syncPurchaseOrderRecord(purchase, beforePurchase, indexes, localMap) {
  try {
    const src = purchase || beforePurchase;
    if (!src) return;
    const refNo = src.voucherNumber || src.invoiceNumber || src.billNumber || src.id;
    const poNumber = `ERP-${String(refNo || 'PUR').trim()}`;
    if (!purchase || src.status === 'cancelled') {
      await authedRequest('/orders/erp-sync', {
        method: 'PUT',
        body: JSON.stringify({
          poNumber,
          ...(!purchase ? { deleted: true } : { cancelled: true }),
          notes: !purchase ? 'Deleted in Lalani ERP' : 'Cancelled in Lalani ERP',
        }),
      });
      return;
    }
    const items = [];
    for (const it of purchase.items || []) {
      if (!it?.name || isTwoBPlaceholder(it.name)) continue;
      const qty = Math.max(1, Math.round(Number(baseQty(it)) || Number(it.quantity) || 1));
      let matched = resolveCatalogProduct(it, indexes, localMap);
      if (!matched) {
        const res = await ensureProductInInventory(it, purchase.supplierName || '', indexes);
        if (res?.mapped) matched = res.mapped;
      }
      if (!matched) continue;
      items.push({
        productId: matched.extProductId,
        sku: matched.sku || `ERP-${matched.extProductId.slice(-6).toUpperCase()}`,
        name: matched.name,
        quantity: qty,
        unitCost: Math.max(0, Number(it.rate) || 0),
      });
    }
    if (!items.length) return;
    await authedRequest('/orders/erp-sync', {
      method: 'PUT',
      body: JSON.stringify({
        poNumber,
        supplierName: purchase.supplierName || 'ERP Supplier',
        items,
        totalAmount: Number(purchase.totalAmount) || 0,
        notes: `ERP Purchase Bill ${purchase.invoiceNumber || refNo}`,
      }),
    });
  } catch { /* non-fatal */ }
}

async function syncSaleOrderRecord(bill, beforeBill, indexes, localMap) {
  try {
    const src = bill || beforeBill;
    if (!src) return;
    const invType = src.invoiceType || src.data?.invoiceType || 'tax-invoice';
    if (!['tax-invoice', 'bill-of-supply', 'composition', 'delivery-challan'].includes(invType)) return;
    const refNo = src.invoiceNumber || src.id;
    const orderNumber = `ERP-${String(refNo || 'INV').trim().toUpperCase()}`;
    if (!bill || bill.status === 'cancelled') {
      await authedRequest('/sales/erp-sync', {
        method: 'PUT',
        body: JSON.stringify({
          orderNumber,
          ...(!bill ? { deleted: true } : { cancelled: true }),
          notes: !bill ? 'Deleted in Lalani ERP' : 'Cancelled in Lalani ERP',
        }),
      });
      return;
    }
    const items = [];
    for (const it of bill.data?.items || bill.items || []) {
      if (!it?.name || it.isCharge) continue;
      const qty = Math.max(1, Math.round(Number(baseQty(it)) || Number(it.quantity) || 1));
      let matched = resolveCatalogProduct(it, indexes, localMap);
      if (!matched) {
        const res = await ensureProductInInventory({
          name: it.name,
          hsn: it.hsn || '',
          rate: Number(it.rate) || 0,
          sellingPrice: Number(it.rate) || 0,
        }, '', indexes);
        if (res?.mapped) matched = res.mapped;
      }
      if (!matched) continue;
      items.push({
        productId: matched.extProductId,
        name: matched.name,
        sku: matched.sku || '',
        quantity: qty,
        unitPrice: Math.max(0, Number(it.rate) || 0),
      });
    }
    if (!items.length) return;
    const cli = bill.data?.client || {};
    const paymentStatus = bill.status === 'paid' ? 'PAID' : (bill.status === 'partial' ? 'PARTIAL' : 'PENDING');
    await authedRequest('/sales/erp-sync', {
      method: 'PUT',
      body: JSON.stringify({
        orderNumber,
        orderType: 'SALE',
        customerName: bill.clientName || cli.name || 'Walk-in Customer',
        customerPhone: cli.phone || '',
        customerEmail: cli.email || '',
        customerGstin: cli.gstin || '',
        customerAddress: [cli.address, cli.city, cli.state].filter(Boolean).join(', '),
        items,
        totalAmount: Number(bill.totalAmount) || 0,
        paymentStatus,
        status: 'CONFIRMED',
        notes: `ERP Invoice ${refNo}`,
      }),
    });
  } catch { /* non-fatal */ }
}

/**
 * Sync net stock delta for a Purchase Bill create / edit / delete to 2026-50 Inventory.
 */
export async function syncPurchaseToInventory(beforePurchase, afterPurchase, localProducts = []) {
  try {
    const catalog = await getExternalCatalog();
    const indexes = buildIndexes(catalog);
    const localMap = new Map((localProducts || []).map((p) => [p.id, p]));

    const deltas = new Map(); // key -> { delta, sampleLine }
    const accumulate = (items, sign) => {
      for (const it of items || []) {
        if (!it?.name || isTwoBPlaceholder(it.name)) continue;
        const q = Number(baseQty(it)) || 0;
        if (!q) continue;
        const matched = resolveCatalogProduct(it, indexes, localMap);
        const key = matched ? `ext:${matched.extProductId}` : `name:${norm(it.name)}`;
        const prev = deltas.get(key) || { delta: 0, sampleLine: it, matched };
        deltas.set(key, {
          delta: prev.delta + sign * q,
          sampleLine: sign > 0 ? it : prev.sampleLine,
          matched: prev.matched || matched,
        });
      }
    };

    accumulate(beforePurchase?.items, -1);
    accumulate(afterPurchase?.items, 1);

    const refNo = afterPurchase?.billNumber || beforePurchase?.billNumber || afterPurchase?.id || beforePurchase?.id || 'Purchase';
    const actionLabel = !afterPurchase ? 'Deleted Purchase' : (beforePurchase ? 'Updated Purchase' : 'Purchase Bill');
    const supplier = afterPurchase?.supplierName || beforePurchase?.supplierName || '';
    const synced = [];
    const createdProducts = [];

    for (const entry of deltas.values()) {
      const qtyDelta = Math.round(entry.delta);
      if (!qtyDelta) continue;
      let target = entry.matched;
      if (!target && qtyDelta > 0) {
        const res = await ensureProductInInventory(entry.sampleLine, supplier, indexes);
        if (res?.mapped) {
          target = res.mapped;
          createdProducts.push(target.name);
        }
      }
      if (!target) continue;
      const adj = await adjustInventoryStock(
        target.extProductId,
        qtyDelta,
        `ERP ${actionLabel} #${refNo}${supplier ? ` (${supplier})` : ''}`,
      );
      if (adj) synced.push({ ...adj, name: target.name });
    }

    await syncPurchaseOrderRecord(afterPurchase, beforePurchase, indexes, localMap);

    return { ok: true, synced, createdProducts };
  } catch (err) {
    return { ok: false, error: err?.message || 'Purchase inventory sync failed' };
  }
}

function billItemSign(bill) {
  if (!bill || bill.status === 'cancelled') return 0;
  const invType = bill.invoiceType || bill.data?.invoiceType || 'tax-invoice';
  return BILL_STOCK_SIGN[invType] ?? -1;
}

/**
 * Sync net stock delta for a Sales Invoice / Credit Note create / edit / delete / restore.
 */
export async function syncSaleToInventory(beforeBill, afterBill, localProducts = []) {
  try {
    const catalog = await getExternalCatalog();
    const indexes = buildIndexes(catalog);
    const localMap = new Map((localProducts || []).map((p) => [p.id, p]));

    const deltas = new Map();
    const accumulateBill = (bill, multiplier) => {
      if (!bill) return;
      const sign = billItemSign(bill);
      if (!sign) return;
      const invType = bill.invoiceType || bill.data?.invoiceType || 'tax-invoice';
      const items = bill.data?.items || bill.items || [];
      for (const it of items) {
        if (invType === 'credit-note' && (it?.returnCondition ?? 'Good') !== 'Good') continue;
        const q = Number(baseQty(it)) || 0;
        if (!q) continue;
        // Handle kits cleanly if present, otherwise standard product line
        const parts = Array.isArray(it.kitItems) && it.kitItems.length
          ? it.kitItems.map((k) => ({ ...it, productId: k.productId, extProductId: k.extProductId, quantity: q * (Number(k.qty) || 0) }))
          : [{ ...it, quantity: q }];
        for (const part of parts) {
          if (!part.quantity) continue;
          const matched = resolveCatalogProduct(part, indexes, localMap);
          if (!matched) continue;
          const key = matched.extProductId;
          const prev = deltas.get(key) || { delta: 0, matched };
          deltas.set(key, {
            delta: prev.delta + multiplier * sign * Number(part.quantity),
            matched,
          });
        }
      }
    };

    // Undo prior bill impact (-1 * before), apply new bill impact (+1 * after)
    accumulateBill(beforeBill, -1);
    accumulateBill(afterBill, 1);

    const refNo = afterBill?.invoiceNumber || afterBill?.id || beforeBill?.invoiceNumber || beforeBill?.id || 'Invoice';
    const party = afterBill?.data?.client?.name || beforeBill?.data?.client?.name || '';
    const invType = afterBill?.invoiceType || beforeBill?.invoiceType || 'tax-invoice';
    const actionLabel = !afterBill
      ? 'Invoice Removed/Trashed'
      : (beforeBill ? 'Invoice Updated' : (invType === 'credit-note' ? 'Credit Note' : 'Sales Invoice'));

    const synced = [];
    for (const entry of deltas.values()) {
      const qtyDelta = Math.round(entry.delta);
      if (!qtyDelta) continue;
      const adj = await adjustInventoryStock(
        entry.matched.extProductId,
        qtyDelta,
        `ERP ${actionLabel} #${refNo}${party ? ` (${party})` : ''}`,
      );
      if (adj) synced.push({ ...adj, name: entry.matched.name });
    }

    await syncSaleOrderRecord(afterBill, beforeBill, indexes, localMap);

    return { ok: true, synced };
  } catch (err) {
    return { ok: false, error: err?.message || 'Sale inventory sync failed' };
  }
}

/**
 * Backfill existing ERP Purchases & Sales into PurchaseOrder / SaleOrder logs
 * on startup without touching Inventory quantities.
 */
export async function syncAllErpOrdersToInventory({ bills = [], purchases = [], localProducts = [] } = {}) {
  try {
    const catalog = await getExternalCatalog();
    const indexes = buildIndexes(catalog);
    const localMap = new Map((localProducts || []).map((p) => [p.id, p]));
    for (const p of purchases) await syncPurchaseOrderRecord(p, null, indexes, localMap);
    for (const b of bills) await syncSaleOrderRecord(b, null, indexes, localMap);
  } catch { /* ignore when Inventory service is offline */ }
}

/**
 * Fetches rental orders & payments from 2026-50 Inventory System.
 */
export async function getExternalRentals() {
  const [salesRes, payRes, agreeRes] = await Promise.all([
    authedRequest('/sales?orderType=RENTAL', { method: 'GET' }),
    authedRequest('/payments', { method: 'GET' }),
    authedRequest('/agreements', { method: 'GET' }),
  ]);
  return {
    sales: salesRes.ok && Array.isArray(salesRes.data) ? salesRes.data : [],
    payments: payRes.ok && Array.isArray(payRes.data) ? payRes.data : [],
    agreements: agreeRes.ok && Array.isArray(agreeRes.data) ? agreeRes.data : [],
  };
}

/**
 * Syncs ONLY actually received rental payment amounts from 2026-50 into ERP data/receipts
 * so unpaid/pending rental amounts are never added to Receipts or Cash & Bank.
 */
export async function syncRentalPaymentsToReceipts({ dataDir, readJSON, writeJSON, deleteFile }) {
  try {
    const { sales, payments } = await getExternalRentals();
    const saleByOrderNo = new Map();
    for (const s of sales) {
      const k = String(s.orderNumber || '').toUpperCase();
      if (k) saleByOrderNo.set(k, s);
    }
    const receiptsDir = path.join(dataDir, 'receipts');
    if (!fs.existsSync(receiptsDir)) fs.mkdirSync(receiptsDir, { recursive: true });

    for (const p of payments) {
      const orderNo = String(p.orderNumber || '').toUpperCase();
      const matchedSale = orderNo ? saleByOrderNo.get(orderNo) : null;
      const isRental = p.paymentFor === 'RENTAL' || !!matchedSale || orderNo.startsWith('RNT-');
      if (!isRental) continue;
      const rcpId = `rcp_rent_${String(p._id)}`;
      const filePath = path.join(receiptsDir, `${rcpId}.json`);
      const received = p.status === 'PAID'
        ? (Number(p.paidAmount) > 0 ? Number(p.paidAmount) : Number(p.amount) || 0)
        : (p.status === 'PARTIAL' ? (Number(p.paidAmount) || 0) : 0);

      if (received > 0.005) {
        const existing = readJSON(filePath, null);
        const dt = p.paidAt || p.updatedAt || p.createdAt || new Date().toISOString();
        const isoDate = String(dt).slice(0, 10);
        const cust = (p.customerId && typeof p.customerId === 'object' ? p.customerId : null)
          || (matchedSale?.customerId && typeof matchedSale.customerId === 'object' ? matchedSale.customerId : null);
        const rentalItems = (matchedSale?.items || []).map((i) => `${i.name} ×${i.quantity}`).join(', ');
        const rec = {
          ...(existing || {}),
          id: rcpId,
          receiptNo: existing?.receiptNo || `RNT-RCP-${String(p.invoiceNumber || p._id).slice(-6).toUpperCase()}`,
          date: existing?.date || isoDate,
          recordedAt: existing?.recordedAt || dt,
          createdAt: existing?.createdAt || dt,
          clientName: cust?.name || existing?.clientName || 'Rental Customer',
          clientPhone: cust?.phone || existing?.clientPhone || '',
          clientAddress: cust?.address || existing?.clientAddress || '',
          clientGstin: cust?.gstin || existing?.clientGstin || '',
          rentalItems: rentalItems || existing?.rentalItems || '',
          ledgerName: 'Rental Account',
          extOrderNumber: orderNo || existing?.extOrderNumber || '',
          againstInvoice: existing?.againstInvoice || p.orderNumber || p.invoiceNumber || 'Rental',
          amount: Math.round(received * 100) / 100,
          paymentMode: existing?.paymentMode || p.method || 'Cash & Bank',
          note: existing?.note || `Rental payment received${rentalItems ? ` (${rentalItems})` : ''}${p.srn ? ` · SRN: ${p.srn}` : ''}`,
          isRentalReceipt: true,
        };
        if (!existing || existing.amount !== rec.amount || existing.clientName !== rec.clientName
          || existing.clientPhone !== rec.clientPhone || existing.rentalItems !== rec.rentalItems || !existing.ledgerName) {
          writeJSON(filePath, rec);
        }
      } else if (fs.existsSync(filePath)) {
        deleteFile(filePath);
      }
    }
  } catch { /* non-fatal if Inventory service is offline */ }
}

/**
 * Adjusts rentalQuantity for a product in 2026-50 Inventory by delta (+ or -),
 * tagged with X-Sync-Source: erp so Inventory does not loop a webhook back to ERP.
 */
export async function adjustRentalAllocationDelta({ extProductId, productId, productName }, deltaQty) {
  try {
    const delta = Math.round(Number(deltaQty) || 0);
    if (!delta) return null;
    const catalog = await getExternalCatalog();
    const indexes = buildIndexes(catalog);
    const matched = resolveCatalogProduct({ extProductId, productId, name: productName }, indexes, new Map());
    if (!matched?.extProductId) return null;
    const nextRental = Math.max(0, Math.min(Number(matched.stock) || 0, (Number(matched.rentalQuantity) || 0) + delta));
    const res = await authedRequest('/inventory/rental-allocation', {
      method: 'PATCH',
      headers: { 'X-Sync-Source': 'erp' },
      body: JSON.stringify({
        productId: matched.extProductId,
        locationId: EXT_LOCATION_ID,
        rentalQuantity: nextRental,
      }),
    });
    return res.ok ? { extProductId: matched.extProductId, name: matched.name, rentalQuantity: res.data?.rentalQuantity ?? nextRental, stock: matched.stock } : null;
  } catch {
    return null;
  }
}

function mapExternalPaymentMethod(mode) {
  const s = String(mode || '').trim().toLowerCase();
  if (s === 'upi') return 'UPI';
  if (s === 'card') return 'Card';
  if (s === 'emi') return 'EMI';
  if (s.includes('neft') || s.includes('bank transfer') || s === 'cheque') return 'NEFT';
  return 'Cash';
}

/**
 * Records a payment against an Inventory System rental order so ERP -> Record Payment works seamlessly.
 */
export async function recordExternalRentalPayment({ customerId, orderNumber, amount, dueDate, paymentMode = 'Cash & Bank', note = '' }) {
  try {
    const amt = Math.round((Number(amount) || 0) * 100) / 100;
    if (!(amt > 0) || !orderNumber || !customerId) return null;
    const invoiceNumber = `RNT-RCP-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const res = await authedRequest('/payments', {
      method: 'POST',
      body: JSON.stringify({
        invoiceNumber,
        customerId,
        orderNumber,
        amount: amt,
        paidAmount: amt,
        status: 'PAID',
        method: mapExternalPaymentMethod(paymentMode),
        paymentFor: 'RENTAL',
        ...(dueDate ? { dueDate } : {}),
        notes: note || `Rental received via Lalani ERP (${orderNumber})`,
      }),
    });
    return res.ok ? res.data : null;
  } catch {
    return null;
  }
}

/**
 * Syncs an ERP Rental Customer Contract to 2026-50 Inventory SaleOrder (orderType: 'RENTAL').
 */
export async function syncErpRentalToInventory(rental, localProducts = [], cancelled = false) {
  try {
    if (!rental) return;
    const catalog = await getExternalCatalog();
    const indexes = buildIndexes(catalog);
    const localMap = new Map((localProducts || []).map((p) => [p.id, p]));
    const orderNumber = `ERP-${String(rental.contractNo || rental.id || 'RNT').trim().toUpperCase()}`;
    if (cancelled) {
      await authedRequest('/sales/erp-sync', {
        method: 'PUT',
        body: JSON.stringify({ orderNumber, deleted: true, notes: 'Rental deleted in Lalani ERP' }),
      });
      return;
    }
    const items = [];
    for (const it of rental.items || []) {
      if (!it?.name) continue;
      let matched = resolveCatalogProduct(it, indexes, localMap);
      if (!matched) {
        const res = await ensureProductInInventory({
          name: it.name,
          rate: Number(it.monthlyRate) || 0,
          sellingPrice: Number(it.monthlyRate) || 0,
        }, '', indexes);
        if (res?.mapped) matched = res.mapped;
      }
      if (!matched) continue;
      items.push({
        productId: matched.extProductId,
        name: matched.name,
        sku: matched.sku || '',
        quantity: Math.max(1, Math.round(Number(it.quantity) || 1)),
        unitPrice: Math.max(0, Number(it.monthlyRate) || 0),
      });
    }
    if (!items.length) return;
    const total = Number(rental.totalInvoiceAmount) || 0;
    const paid = Number(rental.paidAmount) || 0;
    const paymentStatus = paid >= total - 0.01 && total > 0 ? 'PAID' : (paid > 0.005 ? 'PARTIAL' : 'PENDING');
    await authedRequest('/sales/erp-sync', {
      method: 'PUT',
      body: JSON.stringify({
        orderNumber,
        orderType: 'RENTAL',
        customerName: rental.customerName || 'Rental Customer',
        customerPhone: rental.customerPhone || '',
        customerEmail: rental.customerEmail || '',
        customerGstin: rental.customerGstin || '',
        customerAddress: rental.customerAddress || '',
        items,
        totalAmount: total,
        paymentStatus,
        status: 'CONFIRMED',
        notes: `ERP Rental Contract (${rental.months || 1} months) #${crypto.createHash('md5').update(orderNumber).digest('hex').slice(0, 6)}`,
      }),
    });
  } catch { /* non-fatal */ }
}

/**
 * Syncs an ERP product create/update/delete (for goods) to Inventory System.
 */
export async function syncProductToInventory(beforeProduct, afterProduct, { syncStock = true } = {}) {
  try {
    const src = afterProduct || beforeProduct;
    if (!src || src.kind === 'service' || !String(src.name || '').trim()) return { ok: true, skipped: true };
    const catalog = await getExternalCatalog();
    const indexes = buildIndexes(catalog);
    const matched = resolveCatalogProduct({
      extProductId: src.extProductId,
      productId: src.id,
      barcode: src.barcode,
      sku: src.sku,
      name: src.name,
    }, indexes, new Map());

    if (!afterProduct) {
      if (matched?.extProductId) {
        const currentStock = Number(matched.stock) || 0;
        if (currentStock > 0) {
          await adjustInventoryStock(matched.extProductId, -currentStock, `ERP Deleted Product (${src.name})`);
        }
      }
      return { ok: true, deleted: Boolean(matched?.extProductId) };
    }

    const cost = Math.max(0, Number(afterProduct.purchasePrice) || Number(afterProduct.costPrice) || 0);
    const selling = Math.max(0, Number(afterProduct.rate) || Number(afterProduct.sellingPrice) || cost);
    let target = matched;

    if (!target) {
      const created = await ensureProductInInventory({
        ...afterProduct,
        rate: cost,
        sellingPrice: selling,
      }, afterProduct.supplierName || '', indexes);
      target = created?.mapped || null;
    } else {
      await authedRequest(`/products/${encodeURIComponent(target.extProductId)}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: String(afterProduct.name).trim(),
          category: String(afterProduct.category || target.category || 'Hardware').trim() || 'Hardware',
          brand: String(afterProduct.brand || target.brand || 'Lalani').trim() || 'Lalani',
          model: String(afterProduct.model || afterProduct.hsn || target.model || afterProduct.name).trim().slice(0, 48) || 'Standard',
          costPrice: cost,
          sellingPrice: selling,
          rentalPricePerMonth: Math.max(0, Number(afterProduct.rentalPricePerMonth) || 0),
          reorderLevel: Math.max(0, Math.round(Number(afterProduct.minStock) || 5)),
          supplierName: String(afterProduct.supplierName || target.supplierName || '').trim(),
          description: String(afterProduct.description || target.description || '').trim(),
          ...(String(afterProduct.barcode || '').trim() ? { barcode: String(afterProduct.barcode).trim() } : {}),
          ...(String(afterProduct.sku || '').trim() ? { sku: String(afterProduct.sku).trim() } : {}),
        }),
      });
    }

    if (target?.extProductId) {
      const stockDelta = syncStock ? Math.round((Number(afterProduct.stock) || 0) - (Number(beforeProduct?.stock) || 0)) : 0;
      if (stockDelta !== 0) {
        await adjustInventoryStock(
          target.extProductId,
          stockDelta,
          `ERP Product ${beforeProduct ? 'Stock Update' : 'Opening Stock'} (${afterProduct.name})`,
        );
      }
      return { ok: true, extProductId: target.extProductId };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.message || 'Product inventory sync failed' };
  }
}

/**
 * Syncs an ERP Stock Adjustment create or delete to Inventory System.
 */
export async function syncStockAdjustmentToInventory(record, isDelete = false, localProducts = []) {
  try {
    if (!record || !record.quantity) return { ok: true, skipped: true };
    const catalog = await getExternalCatalog();
    const indexes = buildIndexes(catalog);
    const localMap = new Map((localProducts || []).map((p) => [p.id, p]));
    let matched = resolveCatalogProduct({ productId: record.productId, name: record.productName }, indexes, localMap);
    if (!matched && record.productName) {
      const created = await ensureProductInInventory({ name: record.productName }, '', indexes);
      matched = created?.mapped || null;
    }
    if (!matched?.extProductId) return { ok: true, skipped: true };
    const delta = (isDelete ? -1 : 1) * Math.round(Number(record.quantity) || 0);
    if (!delta) return { ok: true, skipped: true };
    const adj = await adjustInventoryStock(
      matched.extProductId,
      delta,
      `ERP ${isDelete ? 'Reverted ' : ''}Stock Adjustment (${record.reason || 'Adjustment'}${record.note ? `: ${record.note}` : ''})`,
    );
    return { ok: true, synced: adj ? [adj] : [] };
  } catch (err) {
    return { ok: false, error: err?.message || 'Stock adjustment inventory sync failed' };
  }
}

/**
 * Syncs an ERP Debit Note (Purchase Return) create/edit/delete to Inventory System.
 */
export async function syncDebitNoteToInventory(beforeNote, afterNote, localProducts = []) {
  try {
    const catalog = await getExternalCatalog();
    const indexes = buildIndexes(catalog);
    const localMap = new Map((localProducts || []).map((p) => [p.id, p]));
    const deltas = new Map();
    const accumulate = (note, sign) => {
      if (!note || note.status === 'cancelled') return;
      for (const it of note.items || []) {
        if (!it?.name) continue;
        const q = Number(baseQty(it)) || Number(it.quantity) || 0;
        if (!q) continue;
        const matched = resolveCatalogProduct(it, indexes, localMap);
        if (!matched?.extProductId) continue;
        const prev = deltas.get(matched.extProductId) || { delta: 0, matched };
        deltas.set(matched.extProductId, { delta: prev.delta + sign * q, matched });
      }
    };
    // Debit note returns goods to supplier (-qty); deleting/reverting restores (+qty)
    accumulate(beforeNote, 1);
    accumulate(afterNote, -1);

    const refNo = afterNote?.dnNumber || beforeNote?.dnNumber || afterNote?.id || beforeNote?.id || 'DN';
    const synced = [];
    for (const entry of deltas.values()) {
      const qtyDelta = Math.round(entry.delta);
      if (!qtyDelta) continue;
      const adj = await adjustInventoryStock(
        entry.matched.extProductId,
        qtyDelta,
        `ERP Debit Note ${!afterNote ? 'Deleted ' : ''}#${refNo}`,
      );
      if (adj) synced.push({ ...adj, name: entry.matched.name });
    }
    return { ok: true, synced };
  } catch (err) {
    return { ok: false, error: err?.message || 'Debit note inventory sync failed' };
  }
}

/**
 * Syncs an ERP Production (manufacturing/assembly) entry create or delete to Inventory System.
 */
export async function syncProductionToInventory(entry, isDelete = false, localProducts = []) {
  try {
    const changes = entry?.stockApplied;
    if (!changes || typeof changes !== 'object') return { ok: true, skipped: true };
    const catalog = await getExternalCatalog();
    const indexes = buildIndexes(catalog);
    const localMap = new Map((localProducts || []).map((p) => [p.id, p]));
    const synced = [];
    const sign = isDelete ? -1 : 1;
    for (const [prodId, change] of Object.entries(changes)) {
      const delta = Math.round(sign * (Number(change) || 0));
      if (!delta) continue;
      const matched = resolveCatalogProduct({ productId: prodId }, indexes, localMap);
      if (!matched?.extProductId) continue;
      const adj = await adjustInventoryStock(
        matched.extProductId,
        delta,
        `ERP Production ${isDelete ? 'Deleted ' : ''}#${entry.id || 'Assembly'}`,
      );
      if (adj) synced.push({ ...adj, name: matched.name });
    }
    return { ok: true, synced };
  } catch (err) {
    return { ok: false, error: err?.message || 'Production inventory sync failed' };
  }
}

/**
 * Syncs an ERP Purchase Order (pending/cancelled) to Inventory System PurchaseOrder log.
 */
export async function syncPurchaseOrderToInventory(order, localProducts = []) {
  try {
    if (!order) return { ok: true, skipped: true };
    const catalog = await getExternalCatalog();
    const indexes = buildIndexes(catalog);
    const localMap = new Map((localProducts || []).map((p) => [p.id, p]));
    const poNumber = `ERP-PO-${String(order.poNumber || order.id || 'PO').trim()}`;
    if (order.status === 'cancelled') {
      await authedRequest('/orders/erp-sync', {
        method: 'PUT',
        body: JSON.stringify({ poNumber, cancelled: true, status: 'CANCELLED', notes: 'Cancelled in Lalani ERP' }),
      });
      return { ok: true, cancelled: true };
    }
    const items = [];
    for (const it of order.items || []) {
      if (!it?.name) continue;
      const qty = Math.max(1, Math.round(Number(baseQty(it)) || Number(it.quantity) || 1));
      let matched = resolveCatalogProduct(it, indexes, localMap);
      if (!matched) {
        const res = await ensureProductInInventory(it, order.supplierName || '', indexes);
        if (res?.mapped) matched = res.mapped;
      }
      if (!matched) continue;
      items.push({
        productId: matched.extProductId,
        sku: matched.sku || `ERP-${matched.extProductId.slice(-6).toUpperCase()}`,
        name: matched.name,
        quantity: qty,
        unitCost: Math.max(0, Number(it.rate) || 0),
      });
    }
    if (!items.length) return { ok: true, skipped: true };
    await authedRequest('/orders/erp-sync', {
      method: 'PUT',
      body: JSON.stringify({
        poNumber,
        supplierName: order.supplierName || 'ERP Supplier',
        items,
        totalAmount: Number(order.totalAmount) || 0,
        status: 'PENDING',
        notes: `ERP Purchase Order ${order.poNumber || order.id}`,
      }),
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.message || 'PO inventory sync failed' };
  }
}

/**
 * Syncs a receipt against an invoice back to the matching SaleOrder paymentStatus in Inventory System.
 */
export async function syncReceiptToInventory(receipt, bills = [], localProducts = []) {
  try {
    if (!receipt) return { ok: true, skipped: true };
    const targetRef = norm(receipt.againstInvoice || receipt.invoiceNumber || '');
    const targetBillId = receipt.billId || '';
    const bill = (bills || []).find((b) => (targetBillId && b.id === targetBillId)
      || (targetRef && (norm(b.invoiceNumber) === targetRef || norm(b.id) === targetRef)));
    if (!bill) return { ok: true, skipped: true };
    const catalog = await getExternalCatalog();
    const indexes = buildIndexes(catalog);
    const localMap = new Map((localProducts || []).map((p) => [p.id, p]));
    await syncSaleOrderRecord(bill, null, indexes, localMap);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.message || 'Receipt inventory sync failed' };
  }
}

