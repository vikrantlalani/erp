import { amountDue, clientKey, countsAsSales, isCancelledBill, parseLocalDate, salesSign } from '../utils.js';
import { bookLines, moneyAccounts } from './accounts.js';

export const LEDGER_ACCOUNT_GROUPS = [
  { id: 'Sundry Debtors', label: 'Sundry Debtors (Customers)', short: 'Sundry Debtors', category: 'party', defaultBalanceSide: 'receivable', hint: 'Customers and companies you bill' },
  { id: 'Sundry Creditors', label: 'Sundry Creditors (Suppliers)', short: 'Sundry Creditors', category: 'party', defaultBalanceSide: 'advance', hint: 'Vendors and suppliers you buy from' },
  { id: 'Sales Accounts', label: 'Sales Accounts', short: 'Sales Accounts', category: 'income', defaultBalanceSide: 'advance', hint: 'Sales and revenue accounts' },
  { id: 'Purchase Accounts', label: 'Purchase Accounts', short: 'Purchase Accounts', category: 'expense', defaultBalanceSide: 'receivable', hint: 'Purchase and stock buying accounts' },
  { id: 'Direct Expenses', label: 'Direct Expenses', short: 'Direct Expenses', category: 'expense', defaultBalanceSide: 'receivable', hint: 'Freight, installation, direct job costs' },
  { id: 'Indirect Expenses', label: 'Indirect Expenses', short: 'Indirect Expenses', category: 'expense', defaultBalanceSide: 'receivable', hint: 'Rent, salaries, utilities, office expenses' },
  { id: 'Direct Incomes', label: 'Direct Incomes', short: 'Direct Incomes', category: 'income', defaultBalanceSide: 'advance', hint: 'Service charges, AMC and repair income' },
  { id: 'Indirect Incomes', label: 'Indirect Incomes', short: 'Indirect Incomes', category: 'income', defaultBalanceSide: 'advance', hint: 'Interest, commission, other income' },
  { id: 'Bank Accounts', label: 'Bank Accounts', short: 'Bank Accounts', category: 'money', defaultBalanceSide: 'receivable', hint: 'Current, savings and OD bank accounts' },
  { id: 'Cash-in-Hand', label: 'Cash-in-Hand', short: 'Cash-in-Hand', category: 'money', defaultBalanceSide: 'receivable', hint: 'Petty cash and counter cash' },
  { id: 'Duties & Taxes', label: 'Duties & Taxes', short: 'Duties & Taxes', category: 'tax', defaultBalanceSide: 'advance', hint: 'GST, TDS and TCS accounts' },
  { id: 'Capital Account', label: 'Capital Account', short: 'Capital Account', category: 'capital', defaultBalanceSide: 'advance', hint: 'Owner capital and drawings' },
  { id: 'Fixed Assets', label: 'Fixed Assets', short: 'Fixed Assets', category: 'asset', defaultBalanceSide: 'receivable', hint: 'Computers, furniture, equipment' },
  { id: 'Current Assets', label: 'Current Assets', short: 'Current Assets', category: 'asset', defaultBalanceSide: 'receivable', hint: 'Deposits, advances, prepaid expenses' },
  { id: 'Current Liabilities', label: 'Current Liabilities', short: 'Current Liabilities', category: 'liability', defaultBalanceSide: 'advance', hint: 'Provisions and short-term liabilities' },
  { id: 'Loans (Liability)', label: 'Loans (Liability)', short: 'Loans (Liability)', category: 'liability', defaultBalanceSide: 'advance', hint: 'Bank loans and term finance' },
];

const GROUP_MAP = new Map(LEDGER_ACCOUNT_GROUPS.map((g) => [g.id, g]));

export const ledgerTypeOf = (ledger) => {
  const t = String(ledger?.accountType || '').trim();
  return GROUP_MAP.has(t) ? t : 'Sundry Debtors';
};

export const ledgerGroupMeta = (type) => GROUP_MAP.get(type) || LEDGER_ACCOUNT_GROUPS[0];

export const LEDGER_FILTER_TABS = [
  ['all', 'All Ledgers'],
  ['Sundry Debtors', 'Sundry Debtors'],
  ['Sundry Creditors', 'Sundry Creditors'],
  ['income', 'Sales & Income'],
  ['expense', 'Purchase & Expenses'],
  ['money', 'Cash & Bank'],
  ['other', 'Assets, Liabilities & Tax'],
];

export function matchesLedgerFilter(ledger, filter) {
  if (!filter || filter === 'all') return true;
  const t = ledgerTypeOf(ledger);
  if (filter === t) return true;
  const meta = ledgerGroupMeta(t);
  if (filter === 'other') return ['tax', 'capital', 'asset', 'liability'].includes(meta.category);
  return meta.category === filter;
}

export function findLedgerForBill(ledgers, bill) {
  if (!Array.isArray(ledgers) || !bill) return null;
  if (bill.ledgerId) {
    const byId = ledgers.find((l) => l.id === bill.ledgerId);
    if (byId) return byId;
  }
  const key = clientKey(bill.clientName);
  if (key) {
    const byName = ledgers.find((l) => clientKey(l.name) === key);
    if (byName) return byName;
  }
  return null;
}

export function ledgerMatchesBill(ledger, bill) {
  if (!ledger || !bill) return false;
  if (bill.ledgerId && ledger.id && bill.ledgerId === ledger.id) return true;
  return clientKey(bill.clientName) === clientKey(ledger.name);
}

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

/**
 * Builds a Tally-style chronological ledger statement:
 * Date, Particulars, Voucher Type, Voucher No, Debit (Dr), Credit (Cr), Running Balance.
 */
export function buildTallyVoucherRows(ledger, { bills = [], receipts = [], purchases = [], expenses = [], rentalTransfers = [], cashEntries = [], transfers = [], suppliers = [], opening = null } = {}) {
  const rows = [];
  const name = ledger?.name || '';
  const type = ledgerTypeOf(ledger);
  const key = clientKey(name);
  const ledgerId = ledger?.id || '';
  const isRentalLedger = !!ledger?.isSystemRental || key === 'rentalaccount' || key === 'rentala/c' || key === 'rental';
  const isCashBankLedger = type === 'Cash-in-Hand' || type === 'Bank Accounts';
  const matchesParty = (rowName, rowLedgerId) => {
    if (ledgerId && rowLedgerId && rowLedgerId === ledgerId) return true;
    return !!key && clientKey(rowName) === key;
  };

  let running = 0;
  const openAmt = Number(opening?.opening ?? ledger?.openingBalance ?? 0) || 0;
  const openType = opening?.type || ledger?.openingBalanceType || 'receivable';
  const openDate = opening?.date || ledger?.openingBalanceDate || '';
  if (openAmt > 0.005) {
    const dr = openType === 'advance' ? 0 : r2(openAmt);
    const cr = openType === 'advance' ? r2(openAmt) : 0;
    running = r2(running + dr - cr);
    rows.push({
      id: 'opening',
      date: openDate,
      particulars: 'Opening Balance',
      voucherType: 'Opening',
      voucherNo: '—',
      debit: dr,
      credit: cr,
      balance: running,
      sortKey: `0_${openDate || '0000-00-00'}`,
    });
  }

  // 0. Unified Cash & Bank ledger: mirrors all Cash & Bank inflows/outflows
  // (sales, purchases, receipts, rental receipts, expenses, transfers, cash entries)
  if (isCashBankLedger) {
    const lines = bookLines({ bills, receipts, expenses, purchases, suppliers, cashEntries, transfers }, moneyAccounts())
      .filter((l) => !l.dropped);
    for (const l of lines) {
      const amt = r2(l.amount);
      if (amt <= 0) continue;
      const vType = l.source === 'purchase' ? 'Purchase'
        : l.source === 'invoice' ? 'Sales'
        : l.source === 'receipts' ? 'Receipt'
        : l.source === 'expenses' ? 'Payment'
        : l.kind === 'opening' ? 'Opening'
        : 'Cash & Bank';
      const particulars = l.name ? `${l.label || vType} · ${l.name}` : (l.label || l.category || vType);
      rows.push({
        id: `cb:${l.key || `${l.source}:${l.date}:${amt}`}`,
        date: l.date || '',
        particulars,
        voucherType: vType,
        voucherNo: l.invoiceNumber || l.receiptNo || '—',
        debit: l.type === 'in' ? amt : 0,
        credit: l.type === 'out' ? amt : 0,
        sortKey: `1_${l.date || ''}_${l.at || l.key || ''}`,
      });
    }
  }

  const seenPaymentKeys = new Set();

  // 1. Sales Invoices / Credit Notes / Sales Ledger postings
  const isSalesIncomeAccount = type === 'Sales Accounts';
  for (const b of (isCashBankLedger ? [] : bills)) {
    if (isCancelledBill(b)) continue;
    const isPartyMatch = matchesParty(b.clientName, b.ledgerId);
    const hasExplicitSalesLedger = !!b.salesLedgerId;
    const isSalesLedgerMatch = (ledgerId && b.salesLedgerId === ledgerId)
      || (isSalesIncomeAccount && !hasExplicitSalesLedger);
    if (!isPartyMatch && !isSalesLedgerMatch) continue;

    if ((isSalesLedgerMatch || isSalesIncomeAccount) && countsAsSales(b)) {
      const sign = salesSign(b);
      const amt = r2(amountDue(b));
      rows.push({
        id: `sales-ledger:${b.id}`,
        date: b.invoiceDate || '',
        particulars: (isPartyMatch ? (b.paymentStatus === 'paid' || b.status === 'paid' ? 'Cash & Bank' : 'Party / Cash Sale') : b.clientName) || 'Cash & Bank / Party A/c',
        voucherType: sign < 0 ? 'Credit Note' : 'Sales',
        voucherNo: b.invoiceNumber || '—',
        debit: sign < 0 ? amt : 0,
        credit: sign < 0 ? 0 : amt,
        sortKey: `1_${b.invoiceDate || ''}_${b.invoiceNumber || ''}`,
        bill: b,
      });
      continue;
    }

    if (isPartyMatch && countsAsSales(b)) {
      const sign = salesSign(b);
      const amt = r2(amountDue(b));
      const isCreditNote = sign < 0;
      rows.push({
        id: `bill:${b.id}`,
        date: b.invoiceDate || '',
        particulars: isCreditNote ? 'Sales Return / Credit Note' : 'Sales A/c',
        voucherType: isCreditNote ? 'Credit Note' : 'Sales',
        voucherNo: b.invoiceNumber || '—',
        debit: isCreditNote ? 0 : amt,
        credit: isCreditNote ? amt : 0,
        sortKey: `1_${b.invoiceDate || ''}_${b.invoiceNumber || ''}`,
        bill: b,
      });

      for (const p of b.payments || []) {
        const pAmt = r2(p.amount);
        if (pAmt <= 0 || p.mode === 'credit-applied' || p.mode === 'credit-transferred-out') continue;
        if (p.id) seenPaymentKeys.add(p.id);
        if (p.receiptNo) seenPaymentKeys.add(`rcp:${p.receiptNo}`);
        rows.push({
          id: `pay:${b.id}:${p.id || p.date}`,
          date: p.date || b.invoiceDate || '',
          particulars: `${p.mode === 'cash' ? 'Cash' : 'Bank / UPI'} (${b.invoiceNumber})`,
          voucherType: 'Receipt',
          voucherNo: p.receiptNo || b.invoiceNumber || '—',
          debit: 0,
          credit: pAmt,
          sortKey: `2_${p.date || b.invoiceDate || ''}_${p.receiptNo || ''}`,
        });
      }
    }
  }

  // 2. Standalone / On-account Receipts & Rental Receipts (Cash & Bank Dr to Rental Cr)
  for (const r of (isCashBankLedger ? [] : receipts)) {
    const isRentalReceiptMatch = isRentalLedger && (r.isRentalReceipt || clientKey(r.ledgerName) === key);
    if (!isRentalReceiptMatch && !matchesParty(r.clientName, r.ledgerId)) continue;
    if (r.id && seenPaymentKeys.has(r.id)) continue;
    if (r.receiptNo && seenPaymentKeys.has(`rcp:${r.receiptNo}`)) continue;
    const amt = r2(r.amount);
    if (amt <= 0) continue;
    const rentalDetail = isRentalReceiptMatch
      ? `Cash & Bank · ${r.clientName || 'Rental Customer'}${r.rentalItems ? ` (${r.rentalItems})` : ''}${r.againstInvoice ? ` · ${r.againstInvoice}` : ''}`
      : (r.paymentMode === 'cash' ? 'Cash' : (r.paymentMode || 'Bank / Receipt'));
    rows.push({
      id: `receipt:${r.id || r.receiptNo}`,
      date: r.date || '',
      particulars: rentalDetail,
      voucherType: 'Receipt',
      voucherNo: r.receiptNo || r.againstInvoice || '—',
      debit: 0,
      credit: amt,
      sortKey: `2_${r.date || ''}_${r.receiptNo || ''}`,
    });
  }

  // 3. Purchase Bills (for Sundry Creditors or Purchase Accounts)
  const isPurchaseAccount = type === 'Purchase Accounts';
  for (const p of (isCashBankLedger ? [] : purchases)) {
    const isSupplier = matchesParty(p.supplierName, p.ledgerId);
    const hasExplicitPurchaseLedger = !!(p.purchaseLedgerId || p.ledgerId);
    const isPurchaseLedgerMatch = (ledgerId && (p.purchaseLedgerId === ledgerId || p.ledgerId === ledgerId))
      || (isPurchaseAccount && !hasExplicitPurchaseLedger);
    if (!isSupplier && !isPurchaseLedgerMatch) continue;
    const total = r2(p.totalAmount ?? p.total ?? 0);
    if (isPurchaseLedgerMatch && !isSupplier) {
      if (total > 0) {
        rows.push({
          id: `pur-ledger:${p.id}`,
          date: p.billDate || p.date || '',
          particulars: p.supplierName || 'Cash & Bank / Party A/c',
          voucherType: 'Purchase',
          voucherNo: p.invoiceNumber || p.voucherNumber || '—',
          debit: total,
          credit: 0,
          sortKey: `1_${p.billDate || p.date || ''}_${p.invoiceNumber || ''}`,
        });
      }
      continue;
    }
    if (total > 0) {
      rows.push({
        id: `pur:${p.id}`,
        date: p.billDate || p.date || '',
        particulars: 'Purchase A/c',
        voucherType: 'Purchase',
        voucherNo: p.invoiceNumber || p.voucherNumber || '—',
        debit: 0,
        credit: total,
        sortKey: `1_${p.billDate || p.date || ''}_${p.invoiceNumber || ''}`,
      });
    }
    for (const pay of p.payments || []) {
      const pAmt = r2(pay.amount);
      if (pAmt <= 0) continue;
      rows.push({
        id: `purpay:${p.id}:${pay.id || pay.date}`,
        date: pay.date || p.billDate || '',
        particulars: `${pay.mode === 'cash' ? 'Cash' : 'Bank'} Payment`,
        voucherType: 'Payment',
        voucherNo: p.invoiceNumber || '—',
        debit: pAmt,
        credit: 0,
        sortKey: `2_${pay.date || p.billDate || ''}`,
      });
    }
  }

  // 4. Expenses matching this ledger (vendor or category)
  for (const e of (isCashBankLedger ? [] : expenses)) {
    const matchVendor = matchesParty(e.vendorName, e.ledgerId);
    const matchCat = !!key && clientKey(e.category) === key;
    if (!matchVendor && !matchCat) continue;
    const amt = r2(e.amount);
    if (amt <= 0) continue;
    const isExpenseHead = type.includes('Expense') || matchCat;
    rows.push({
      id: `exp:${e.id}`,
      date: e.date || '',
      particulars: e.description || e.category || e.vendorName || 'Expense',
      voucherType: 'Payment',
      voucherNo: e.invoiceNo || '—',
      debit: isExpenseHead ? amt : 0,
      credit: isExpenseHead ? 0 : amt,
      sortKey: `1_${e.date || ''}_${e.id || ''}`,
    });
  }

  // 5. Rental Stock Transfers (Rental Dr to Purchase Cr)
  for (const tr of rentalTransfers) {
    const amt = r2(tr.amount);
    if (!(amt > 0)) continue;
    if (isRentalLedger) {
      rows.push({
        id: `rtr-dr:${tr.id}`,
        date: tr.date || '',
        particulars: `${tr.purchaseLedgerName || 'Purchase A/c'} (${tr.quantity}× ${tr.productName} kept for rental)`,
        voucherType: 'Transfer',
        voucherNo: tr.transferNo || '—',
        debit: amt,
        credit: 0,
        sortKey: `1_${tr.date || ''}_${tr.transferNo || tr.id}`,
      });
    } else if (isPurchaseAccount) {
      const trPurId = tr.purchaseLedgerId || '';
      const matchesPur = trPurId ? (trPurId === ledgerId) : (!key || key === clientKey(tr.purchaseLedgerName) || /purchase/i.test(name));
      if (!matchesPur) continue;
      rows.push({
        id: `rtr-cr:${tr.id}`,
        date: tr.date || '',
        particulars: `Rental Account (${tr.quantity}× ${tr.productName} transferred to rental)`,
        voucherType: 'Transfer',
        voucherNo: tr.transferNo || '—',
        debit: 0,
        credit: amt,
        sortKey: `1_${tr.date || ''}_${tr.transferNo || tr.id}`,
      });
    }
  }

  const openingRows = rows.filter((r) => r.id === 'opening');
  const txnRows = rows.filter((r) => r.id !== 'opening').sort((a, b) => a.sortKey.localeCompare(b.sortKey));

  let bal = running;
  const finalRows = [...openingRows];
  for (const row of txnRows) {
    bal = r2(bal + row.debit - row.credit);
    finalRows.push({ ...row, balance: bal });
  }
  const totalDebit = r2(finalRows.reduce((s, r) => s + r.debit, 0));
  const totalCredit = r2(finalRows.reduce((s, r) => s + r.credit, 0));
  return {
    rows: finalRows,
    totalDebit,
    totalCredit,
    closingBalance: bal,
    formatDate: (d) => (d ? parseLocalDate(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'),
  };
}

