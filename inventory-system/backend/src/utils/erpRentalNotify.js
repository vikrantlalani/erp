const env = globalThis.process?.env || {};
let erpApiPort = 0;
function setErpApiPort(port) {
  erpApiPort = Number(port) || 0;
}
function getErpApi() {
  if (env.LALANI_ERP_API) return env.LALANI_ERP_API.replace(/\/+$/, '');
  return `http://127.0.0.1:${erpApiPort || env.PORT || 47371}/api`;
}

/**
 * Notifies Lalani ERP whenever rentalQuantity changes in the Inventory System
 * so a "Rental Dr to Purchase Cr" stock transfer entry stays in sync.
 * Skipped when initiated by ERP itself (X-Sync-Source: erp).
 */
async function notifyErpRentalTransfer(req, { productId, productName, delta, unitCost, reason, poNumber } = {}) {
  try {
    if (!delta || Math.round(delta) === 0) return;
    if (String(req?.headers?.['x-sync-source'] || '').toLowerCase() === 'erp') return;
    await fetch(`${getErpApi()}/rental-transfers/from-inventory`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        extProductId: productId ? String(productId) : '',
        productName: productName || '',
        delta: Math.round(delta),
        unitCost: Number(unitCost) || 0,
        reason: reason || '',
        poNumber: poNumber || '',
      }),
      signal: AbortSignal.timeout(2500),
    });
  } catch { /* non-fatal when ERP is offline */ }
}

module.exports = { notifyErpRentalTransfer, setErpApiPort };

