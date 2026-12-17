import { Fragment, useState, useEffect, useMemo } from 'react';
import { Laptop, Plus, Search, Trash2, ChevronDown, ChevronRight, IndianRupee, Calendar, X, Save, Boxes, ArrowRightLeft } from 'lucide-react';
import { getAllRentals, saveRental, deleteRental, recordRentalPayment, saveQuickRentalReceipt, getAllRentalTransfers, saveRentalTransfer, deleteRentalTransfer, getAllClients, getAllProducts, getProfile } from '../store';
import { formatCurrency, localToday, parseLocalDate } from '../utils';
import { ledgerTypeOf } from '../utils/ledgerTypes';
import { RECEIPTS_CHANGED_EVENT } from '../utils/receiptAlloc';
import { toast } from './Toast';
import { confirmAction } from './ConfirmModal';
import PageHeader from './PageHeader';
import ComboInput from './ComboInput';

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const showDate = (d) => (d ? parseLocalDate(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
const addMonthsIso = (iso, offset) => {
  const [y, m, d] = String(iso || localToday()).split('-').map(Number);
  if (!y || !m || !d) return localToday();
  const target = new Date(y, m - 1 + offset, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  const dt = new Date(target.getFullYear(), target.getMonth(), Math.min(d, lastDay));
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
};

const emptyContract = () => ({
  customerName: '',
  customerPhone: '',
  customerGstin: '',
  customerAddress: '',
  startDate: localToday(),
  months: 6,
  initialPaidAmount: '',
  notes: '',
  items: [{ name: '', productId: '', extProductId: '', quantity: 1, monthlyRate: '' }],
});

const emptyTransfer = () => ({
  productName: '',
  productId: '',
  extProductId: '',
  quantity: 1,
  unitCost: '',
  purchaseLedgerId: '',
  date: localToday(),
  note: '',
});

const emptyQuickPay = () => ({
  customerName: '',
  customerPhone: '',
  customerAddress: '',
  customerGstin: '',
  rentalItems: '',
  ref: '',
  amount: '',
  date: localToday(),
  paymentMode: 'Cash & Bank',
  note: '',
});

export default function RentalsView() {
  const [rentals, setRentals] = useState([]);
  const [transfers, setTransfers] = useState([]);
  const [products, setProducts] = useState([]);
  const [ledgers, setLedgers] = useState([]);
  const [profile, setProfile] = useState(null);
  const [activeTab, setActiveTab] = useState('customers');
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState({});
  const [showNew, setShowNew] = useState(false);
  const [showTransfer, setShowTransfer] = useState(false);
  const [showQuickPay, setShowQuickPay] = useState(false);
  const [form, setForm] = useState(emptyContract);
  const [transferForm, setTransferForm] = useState(emptyTransfer);
  const [quickPayForm, setQuickPayForm] = useState(emptyQuickPay);
  const [saving, setSaving] = useState(false);
  const [payModal, setPayModal] = useState(null); // { rental, monthIndex, amount, date, note }

  const load = async () => {
    try {
      const [rentRes, trList, prods, clis, prof] = await Promise.all([
        getAllRentals(),
        getAllRentalTransfers().catch(() => []),
        getAllProducts().catch(() => []),
        getAllClients().catch(() => []),
        getProfile().catch(() => null),
      ]);
      setRentals(Array.isArray(rentRes?.rentals) ? rentRes.rentals : (Array.isArray(rentRes) ? rentRes : []));
      setTransfers(Array.isArray(trList) ? trList : []);
      setProducts(Array.isArray(prods) ? prods : []);
      setLedgers(Array.isArray(clis) ? clis : []);
      setProfile(prof || null);
    } catch {
      toast('Failed to load rental records', 'error');
    }
  };

  useEffect(() => { load(); }, []);

  const purchaseLedgers = useMemo(
    () => ledgers.filter((l) => ledgerTypeOf(l) === 'Purchase Accounts'),
    [ledgers],
  );

  const saleProductOptions = useMemo(() => products.map((p) => {
    const forSale = p.saleQuantity !== undefined ? p.saleQuantity : (p.stock ?? 0);
    const cost = Number(p.purchasePrice) || Number(p.rate) || 0;
    return {
      value: p.name,
      label: `For Sale: ${forSale} · Rental: ${p.rentalQuantity ?? 0} · Cost ₹${cost}`,
    };
  }), [products]);

  const transferTotalValue = useMemo(
    () => r2(transfers.reduce((s, t) => s + (Number(t.amount) || 0), 0)),
    [transfers],
  );

  const productOptions = useMemo(() => products.map((p) => {
    const rentalAvail = p.rentalQuantity !== undefined ? p.rentalQuantity : (p.stock ?? 0);
    const rentRate = Number(p.rentalPricePerMonth) > 0 ? p.rentalPricePerMonth : Math.round((Number(p.sellingPrice || p.rate) || 0) * 0.08);
    return {
      value: p.name,
      label: `For Rental: ${rentalAvail} (Total: ${p.stock ?? 0}) · Suggested ₹${rentRate}/mo`,
    };
  }), [products]);

  const customerOptions = useMemo(() => ledgers.map((l) => ({
    value: l.name,
    label: [l.accountType || 'Sundry Debtors', l.phone || l.gstin].filter(Boolean).join(' · '),
  })), [ledgers]);

  const rentalStockTotal = useMemo(
    () => products.reduce((s, p) => s + (Number(p.rentalQuantity) || 0), 0),
    [products],
  );

  const totals = useMemo(() => {
    const totalInvoice = r2(rentals.reduce((s, r) => s + (Number(r.totalInvoiceAmount) || 0), 0));
    const totalReceived = r2(rentals.reduce((s, r) => s + (Number(r.paidAmount) || 0), 0));
    return {
      customers: new Set(rentals.map((r) => String(r.customerName || '').trim().toLowerCase()).filter(Boolean)).size,
      totalInvoice,
      totalReceived,
      pending: r2(Math.max(0, totalInvoice - totalReceived)),
    };
  }, [rentals]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rentals;
    return rentals.filter((r) =>
      String(r.customerName || '').toLowerCase().includes(q)
      || String(r.contractNo || '').toLowerCase().includes(q)
      || (r.items || []).some((it) => String(it.name || '').toLowerCase().includes(q)));
  }, [rentals, search]);

  const toggleExpand = (id) => setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));

  const pickCustomer = (name) => {
    const match = ledgers.find((l) => String(l.name || '').trim().toLowerCase() === String(name || '').trim().toLowerCase());
    setForm((prev) => ({
      ...prev,
      customerName: name,
      ...(match ? {
        customerPhone: match.phone || prev.customerPhone,
        customerGstin: match.gstin || prev.customerGstin,
        customerAddress: [match.address, match.city, match.state].filter(Boolean).join(', ') || prev.customerAddress,
      } : {}),
    }));
  };

  const updateItem = (idx, field, value) => {
    setForm((prev) => {
      const nextItems = [...prev.items];
      let next = { ...nextItems[idx], [field]: value };
      if (field === 'name') {
        const prod = products.find((p) => String(p.name || '').trim().toLowerCase() === String(value || '').trim().toLowerCase());
        if (prod) {
          const suggested = Number(prod.rentalPricePerMonth) > 0
            ? Number(prod.rentalPricePerMonth)
            : Math.round((Number(prod.sellingPrice || prod.rate) || 0) * 0.08);
          next = {
            ...next,
            productId: prod.id,
            extProductId: prod.extProductId || '',
            monthlyRate: suggested || next.monthlyRate,
          };
        }
      }
      nextItems[idx] = next;
      return { ...prev, items: nextItems };
    });
  };

  const handleSaveContract = async (e) => {
    e.preventDefault();
    if (!form.customerName.trim()) { toast('Customer name is required', 'warning'); return; }
    const validItems = form.items.filter((i) => String(i.name || '').trim() && Number(i.monthlyRate) >= 0);
    if (!validItems.length) { toast('Add at least one rental product with monthly rent', 'warning'); return; }
    const months = Math.max(1, Math.min(60, parseInt(form.months, 10) || 1));
    const monthlyTotal = r2(validItems.reduce((s, i) => s + (Number(i.quantity) || 1) * (Number(i.monthlyRate) || 0), 0));
    if (monthlyTotal <= 0) { toast('Monthly invoice amount must be more than 0', 'warning'); return; }

    setSaving(true);
    try {
      const res = await saveRental({
        customerName: form.customerName.trim(),
        customerPhone: form.customerPhone.trim(),
        customerGstin: form.customerGstin.trim(),
        customerAddress: form.customerAddress.trim(),
        startDate: form.startDate || localToday(),
        months,
        monthlyTotal,
        initialPaidAmount: Math.max(0, Number(form.initialPaidAmount) || 0),
        notes: form.notes.trim(),
        items: validItems.map((i) => ({
          name: i.name.trim(),
          productId: i.productId || '',
          extProductId: i.extProductId || '',
          quantity: Math.max(1, Number(i.quantity) || 1),
          monthlyRate: Number(i.monthlyRate) || 0,
        })),
        ownerGstin: profile?.gstin || '',
        ownerName: profile?.businessName || '',
      });
      toast('Rental contract saved' + ((Number(form.initialPaidAmount) || 0) > 0 ? ' & received amount added to Receipts' : ''), 'success');
      if (res?.id) setExpanded((prev) => ({ ...prev, [res.id]: true }));
      setShowNew(false);
      setForm(emptyContract());
      window.dispatchEvent(new Event(RECEIPTS_CHANGED_EVENT));
      await load();
    } catch {
      toast('Could not save rental contract', 'error');
    } finally {
      setSaving(false);
    }
  };

  const openReceiveModal = (rental, monthRow = null) => {
    const due = monthRow
      ? r2(Math.max(0, (Number(monthRow.invoiceAmount) || 0) - (Number(monthRow.paidAmount) || 0)))
      : r2(Math.max(0, (Number(rental.totalInvoiceAmount) || 0) - (Number(rental.paidAmount) || 0)));
    setPayModal({
      rental,
      monthIndex: monthRow ? monthRow.monthIndex : null,
      amount: due > 0 ? String(due) : '',
      date: localToday(),
      paymentMode: 'Cash & Bank',
      note: monthRow ? `Rent for ${monthRow.monthLabel}` : 'Rental payment received',
    });
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (!payModal) return;
    const amt = r2(payModal.amount);
    if (!(amt > 0)) { toast('Enter a received amount greater than 0', 'warning'); return; }
    setSaving(true);
    try {
      await recordRentalPayment(payModal.rental.id, {
        monthIndex: payModal.monthIndex,
        amount: amt,
        date: payModal.date || localToday(),
        paymentMode: payModal.paymentMode || 'Cash & Bank',
        note: payModal.note || '',
      });
      toast(`Receipt of ${formatCurrency(amt)} added to ERP Receipts & Cash & Bank`, 'success');
      setPayModal(null);
      window.dispatchEvent(new Event(RECEIPTS_CHANGED_EVENT));
      await load();
    } catch (err) {
      toast(err?.message || 'Could not record rental payment', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (rental) => {
    if (rental.fromInventorySystem) {
      toast('Manage Inventory System rental orders inside Inventory System → Sales & Rentals', 'info');
      return;
    }
    const ok = await confirmAction({
      title: `Delete rental for ${rental.customerName}?`,
      message: 'This removes the rental schedule from Rentals. Receipts already issued remain in your books unless deleted from Receipts.',
      confirmLabel: 'Delete',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await deleteRental(rental.id);
      toast('Rental contract deleted', 'success');
      load();
    } catch {
      toast('Failed to delete rental contract', 'error');
    }
  };

  const pickTransferProduct = (name) => {
    const prod = products.find((p) => String(p.name || '').trim().toLowerCase() === String(name || '').trim().toLowerCase());
    setTransferForm((prev) => ({
      ...prev,
      productName: name,
      ...(prod ? {
        productId: prod.id || '',
        extProductId: prod.extProductId || '',
        unitCost: Number(prod.purchasePrice) || Number(prod.rate) || prev.unitCost,
      } : {}),
    }));
  };

  const handleSaveTransfer = async (e) => {
    e.preventDefault();
    const qty = Math.round(Number(transferForm.quantity) || 0);
    if (!transferForm.productName.trim() || qty <= 0) {
      toast('Select a product and quantity greater than 0', 'warning');
      return;
    }
    const cost = Math.max(0, Number(transferForm.unitCost) || 0);
    const chosenPur = purchaseLedgers.find((l) => l.id === transferForm.purchaseLedgerId) || purchaseLedgers[0];
    setSaving(true);
    try {
      await saveRentalTransfer({
        productName: transferForm.productName.trim(),
        productId: transferForm.productId || '',
        extProductId: transferForm.extProductId || '',
        quantity: qty,
        unitCost: cost,
        purchaseLedgerId: chosenPur?.id || '',
        purchaseLedgerName: chosenPur?.name || 'Purchase Account',
        date: transferForm.date || localToday(),
        note: transferForm.note.trim(),
      });
      toast(`Transferred ${qty}× ${transferForm.productName} to Rental (Rental Dr → Purchase Cr)`, 'success');
      setShowTransfer(false);
      setTransferForm(emptyTransfer());
      setActiveTab('transfers');
      await load();
    } catch (err) {
      toast(err?.message || 'Could not transfer stock to Rental', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTransfer = async (tr) => {
    const ok = await confirmAction({
      title: `Reverse transfer for ${tr.productName}?`,
      message: `Removes this Rental Dr to Purchase Cr entry (${formatCurrency(tr.amount)}) and moves ${tr.quantity} unit(s) back from Rental Stock in Inventory.`,
      confirmLabel: 'Reverse Transfer',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await deleteRentalTransfer(tr.id);
      toast('Transfer reversed cleanly', 'success');
      await load();
    } catch {
      toast('Could not reverse transfer', 'error');
    }
  };

  const handleQuickPay = async (e) => {
    e.preventDefault();
    const amt = r2(quickPayForm.amount);
    if (!quickPayForm.customerName.trim()) { toast('Customer name is required', 'warning'); return; }
    if (!(amt > 0)) { toast('Enter received amount greater than 0', 'warning'); return; }
    setSaving(true);
    try {
      await saveQuickRentalReceipt({
        customerName: quickPayForm.customerName.trim(),
        customerPhone: quickPayForm.customerPhone.trim(),
        customerAddress: quickPayForm.customerAddress.trim(),
        customerGstin: quickPayForm.customerGstin.trim(),
        rentalItems: quickPayForm.rentalItems.trim(),
        ref: quickPayForm.ref.trim() || 'Direct Rental',
        amount: amt,
        date: quickPayForm.date || localToday(),
        paymentMode: quickPayForm.paymentMode || 'Cash & Bank',
        note: quickPayForm.note.trim(),
        ownerGstin: profile?.gstin || '',
        ownerName: profile?.businessName || '',
      });
      toast(`Receipt of ${formatCurrency(amt)} saved (Cash & Bank Dr → Rental Cr)`, 'success');
      setShowQuickPay(false);
      setQuickPayForm(emptyQuickPay());
      window.dispatchEvent(new Event(RECEIPTS_CHANGED_EVENT));
      await load();
    } catch (err) {
      toast(err?.message || 'Could not record rental receipt', 'error');
    } finally {
      setSaving(false);
    }
  };

  const formMonthlyTotal = r2(form.items.reduce((s, i) => s + (Number(i.quantity) || 1) * (Number(i.monthlyRate) || 0), 0));
  const formTotalInvoice = r2(formMonthlyTotal * Math.max(1, parseInt(form.months, 10) || 1));

  return (
    <div className="dashboard-container">
      <PageHeader
        title="Rentals (Laptop & IT Peripherals)"
        subtitle="Transfer stock (Rental Dr → Purchase Cr) & receive rent (Cash & Bank Dr → Rental Cr) with full customer receipts"
        actions={
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-secondary" onClick={() => {
              setTransferForm({ ...emptyTransfer(), purchaseLedgerId: purchaseLedgers[0]?.id || '' });
              setShowTransfer(true);
            }}>
              <ArrowRightLeft size={16} /> Transfer from Purchase
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => { setQuickPayForm(emptyQuickPay()); setShowQuickPay(true); }}>
              <IndianRupee size={16} /> Receive Rental Money
            </button>
            <button type="button" className="btn btn-primary" onClick={() => { setForm(emptyContract()); setShowNew(true); }}>
              <Plus size={16} /> New Rental Customer
            </button>
          </div>
        }
      />

      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))' }}>
        <div className="stat-card">
          <div className="stat-icon stat-icon-blue"><Laptop size={22} /></div>
          <div><p className="stat-label">Rental Customers</p><h2 className="stat-value">{totals.customers}</h2></div>
        </div>
        <div className="stat-card">
          <div className="stat-icon stat-icon-purple"><ArrowRightLeft size={22} /></div>
          <div><p className="stat-label">Transferred (Rental Dr)</p><h2 className="stat-value">{formatCurrency(transferTotalValue)}</h2></div>
        </div>
        <div className="stat-card">
          <div className="stat-icon stat-icon-green"><IndianRupee size={22} /></div>
          <div><p className="stat-label">Received (In Receipts)</p><h2 className="stat-value">{formatCurrency(totals.totalReceived)}</h2></div>
        </div>
        <div className="stat-card">
          <div className="stat-icon stat-icon-blue"><Boxes size={22} /></div>
          <div><p className="stat-label">Inventory Rental Stock</p><h2 className="stat-value">{rentalStockTotal} units</h2></div>
        </div>
      </div>

      <div className="notice notice-info mb-6" style={{ fontSize: '0.82rem', padding: '0.6rem 0.9rem' }}>
        <strong>Accounting Flow (No Extra Customer Ledgers Needed):</strong> Keeping purchased hardware for rental posts <strong>Rental Account Dr → Purchase A/c Cr</strong>. Receiving rent money posts <strong>Cash &amp; Bank Dr → Rental Account Cr</strong> with complete customer name &amp; contact details printed on Receipts.
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
          <button type="button" className={`erp-report-pill${activeTab === 'customers' ? ' active' : ''}`} onClick={() => setActiveTab('customers')}>
            Rental Customers ({filtered.length})
          </button>
          <button type="button" className={`erp-report-pill${activeTab === 'transfers' ? ' active' : ''}`} onClick={() => setActiveTab('transfers')}>
            Stock Transfers: Rental Dr → Purchase Cr ({transfers.length})
          </button>
        </div>
        {activeTab === 'customers' && (
          <div className="search-box" style={{ maxWidth: 340, flex: '1 1 240px' }}>
            <Search size={16} className="search-icon" />
            <input
              type="text"
              className="search-input"
              placeholder="Search rental customer, hardware or ref..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        )}
      </div>

      {activeTab === 'transfers' ? (
        <div className="glass-panel">
          <div className="table-header">
            <h3>Stock Transferred to Rental (Rental Account Dr → Purchase Account Cr)</h3>
          </div>
          {transfers.length === 0 ? (
            <div className="empty-state">
              <ArrowRightLeft size={44} />
              <p>No stock transfers recorded yet. Click <strong>Transfer from Purchase</strong> above, or set <strong>For Rental</strong> qty when entering a Purchase Bill or adjusting Inventory stock.</p>
            </div>
          ) : (
            <div className="table-scroll">
              <table className="data-table" style={{ minWidth: 760 }}>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Transfer Ref</th>
                    <th>Hardware Item</th>
                    <th style={{ textAlign: 'right' }}>Qty</th>
                    <th style={{ textAlign: 'right' }}>Cost / Unit</th>
                    <th style={{ textAlign: 'right' }}>Rental Dr / Purchase Cr</th>
                    <th>Credited Ledger</th>
                    <th className="col-center">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {transfers.map((tr) => (
                    <tr key={tr.id}>
                      <td className="text-muted">{showDate(tr.date)}</td>
                      <td><span className="invoice-badge">{tr.transferNo}</span></td>
                      <td>
                        <div className="font-medium">{tr.productName}</div>
                        {tr.note && <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>{tr.note}</div>}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>{tr.quantity}</td>
                      <td style={{ textAlign: 'right' }}>{formatCurrency(tr.unitCost || 0)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700, color: '#2563eb' }}>{formatCurrency(tr.amount || 0)}</td>
                      <td>{tr.purchaseLedgerName || 'Purchase Account'}</td>
                      <td className="col-center">
                        <button type="button" className="icon-btn icon-btn-red" onClick={() => handleDeleteTransfer(tr)} title="Reverse transfer">
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
      <div className="glass-panel">
        <div className="table-header">
          <h3>Rental Customers &amp; Monthly Schedules</h3>
        </div>
        {filtered.length === 0 ? (
          <div className="empty-state">
            <Laptop size={48} />
            <p>{search ? 'No matching rental customers found.' : 'No rental contracts yet. Click "New Rental Customer" to add laptop or IT peripheral rentals.'}</p>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table" style={{ minWidth: 820 }}>
              <thead>
                <tr>
                  <th style={{ width: 32 }} />
                  <th>Customer</th>
                  <th>Rented Items</th>
                  <th>Start Date · Months</th>
                  <th style={{ textAlign: 'right' }}>Total Invoice Amt</th>
                  <th style={{ textAlign: 'right' }}>Received</th>
                  <th style={{ textAlign: 'right' }}>Pending</th>
                  <th className="col-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => {
                  const isOpen = !!expanded[r.id];
                  const totalInv = r2(r.totalInvoiceAmount);
                  const received = r2(r.paidAmount);
                  const pending = r2(Math.max(0, totalInv - received));
                  const monthsList = Array.isArray(r.schedule) && r.schedule.length
                    ? r.schedule
                    : Array.from({ length: Math.max(1, Number(r.months) || 1) }, (_, idx) => ({
                        monthIndex: idx + 1,
                        monthLabel: `Month ${idx + 1}`,
                        dueDate: addMonthsIso(r.startDate || r.createdAt?.slice(0, 10) || localToday(), idx),
                        invoiceRef: `${r.contractNo || r.id}-M${String(idx + 1).padStart(2, '0')}`,
                        invoiceAmount: r2(totalInv / Math.max(1, Number(r.months) || 1)),
                        paidAmount: 0,
                        status: 'Pending',
                      }));
                  return (
                    <Fragment key={r.id}>
                      <tr>
                        <td>
                          <button type="button" className="icon-btn" onClick={() => toggleExpand(r.id)} title={isOpen ? 'Hide monthly schedule' : 'Show monthly invoice schedule'}>
                            {isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                          </button>
                        </td>
                        <td>
                          <div className="font-medium">{r.customerName}</div>
                          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                            {r.contractNo || r.id}{r.fromInventorySystem ? ' · Inventory System' : ''}
                          </div>
                        </td>
                        <td style={{ whiteSpace: 'normal', maxWidth: 240 }}>
                          {(r.items || []).map((it) => `${it.name} ×${it.quantity}`).join(', ') || 'Hardware Rental'}
                        </td>
                        <td>
                          <div>{showDate(r.startDate || r.createdAt?.slice(0, 10))}</div>
                          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{monthsList.length} month{monthsList.length === 1 ? '' : 's'}</div>
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatCurrency(totalInv)}</td>
                        <td style={{ textAlign: 'right', fontWeight: 600, color: 'var(--success)' }}>{formatCurrency(received)}</td>
                        <td style={{ textAlign: 'right', fontWeight: 600, color: pending > 0 ? 'var(--danger)' : 'var(--text-muted)' }}>{formatCurrency(pending)}</td>
                        <td>
                          <div className="table-actions" style={{ justifyContent: 'center' }}>
                            <button type="button" className="btn btn-secondary" style={{ padding: '0.28rem 0.55rem', fontSize: '0.74rem' }} onClick={() => toggleExpand(r.id)}>
                              {isOpen ? 'Hide Months' : 'Months'}
                            </button>
                            {pending > 0.005 && (
                              <button type="button" className="btn btn-primary" style={{ padding: '0.28rem 0.55rem', fontSize: '0.74rem' }} onClick={() => openReceiveModal(r)}>
                                + Receive
                              </button>
                            )}
                            {!r.fromInventorySystem && (
                              <button type="button" className="icon-btn icon-btn-red" onClick={() => handleDelete(r)} title="Delete contract">
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr>
                          <td colSpan={8} style={{ background: 'var(--bg-secondary)', padding: '0.85rem 1.25rem' }}>
                            <div style={{ fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.5rem' }}>
                              Monthly Rental Invoices — {r.customerName}
                            </div>
                            <table className="data-table" style={{ background: 'var(--bg-primary)' }}>
                              <thead>
                                <tr>
                                  <th>Month</th>
                                  <th>Invoice Date</th>
                                  <th>Invoice Ref</th>
                                  <th style={{ textAlign: 'right' }}>Month Invoice Amt</th>
                                  <th style={{ textAlign: 'right' }}>Received Amt</th>
                                  <th>Status</th>
                                  <th className="col-center">Action</th>
                                </tr>
                              </thead>
                              <tbody>
                                {monthsList.map((m) => {
                                  const mDue = r2(Math.max(0, (Number(m.invoiceAmount) || 0) - (Number(m.paidAmount) || 0)));
                                  return (
                                    <tr key={m.monthIndex}>
                                      <td>{m.monthLabel || `Month ${m.monthIndex}`}</td>
                                      <td>{showDate(m.dueDate)}</td>
                                      <td><code>{m.invoiceRef}</code></td>
                                      <td style={{ textAlign: 'right', fontWeight: 600 }}>{formatCurrency(m.invoiceAmount)}</td>
                                      <td style={{ textAlign: 'right', color: 'var(--success)', fontWeight: 600 }}>{formatCurrency(m.paidAmount || 0)}</td>
                                      <td>
                                        <span className={`type-badge`} style={{
                                          color: mDue <= 0.005 ? '#059669' : (m.paidAmount > 0 ? '#d97706' : '#dc2626'),
                                        }}>
                                          {mDue <= 0.005 ? 'Paid' : (m.paidAmount > 0 ? 'Partial' : 'Pending')}
                                        </span>
                                      </td>
                                      <td className="col-center">
                                        {mDue > 0.005 ? (
                                          <button type="button" className="btn btn-primary" style={{ padding: '0.2rem 0.55rem', fontSize: '0.72rem' }} onClick={() => openReceiveModal(r, m)}>
                                            Record Received
                                          </button>
                                        ) : (
                                          <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                                            {m.paidDate ? `Paid ${showDate(m.paidDate)}` : '—'}
                                          </span>
                                        )}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      )}

      {showTransfer && (
        <div className="modal-overlay" onClick={() => setShowTransfer(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 520 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <h3 className="section-title" style={{ margin: 0 }}>Transfer Purchased Stock to Rental</h3>
              <button type="button" className="icon-btn" onClick={() => setShowTransfer(false)}><X size={18} /></button>
            </div>
            <div className="notice notice-info" style={{ fontSize: '0.8rem', padding: '0.5rem 0.75rem', marginBottom: '0.85rem' }}>
              Journal Entry: <strong>Rental Account Dr</strong> → <strong>Purchase A/c Cr</strong> (Cash &amp; Bank is untouched; Rental Stock in Inventory increases).
            </div>
            <form onSubmit={handleSaveTransfer}>
              <div className="form-group">
                <label className="form-label">Product / Hardware *</label>
                <ComboInput
                  className="form-input"
                  value={transferForm.productName}
                  options={saleProductOptions}
                  placeholder="Pick product from Inventory..."
                  onChange={(e) => pickTransferProduct(e.target.value)}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="form-group">
                  <label className="form-label">Qty to Keep for Rental *</label>
                  <input type="number" min="1" step="1" className="form-input" value={transferForm.quantity}
                    onChange={(e) => setTransferForm((p) => ({ ...p, quantity: e.target.value }))} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Purchase Cost / Unit (₹) *</label>
                  <input type="number" min="0" step="0.01" className="form-input" value={transferForm.unitCost}
                    onChange={(e) => setTransferForm((p) => ({ ...p, unitCost: e.target.value }))} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Transfer Date *</label>
                  <input type="date" className="form-input" value={transferForm.date}
                    onChange={(e) => setTransferForm((p) => ({ ...p, date: e.target.value }))} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Credit Purchase Ledger</label>
                  <select className="form-input" value={transferForm.purchaseLedgerId}
                    onChange={(e) => setTransferForm((p) => ({ ...p, purchaseLedgerId: e.target.value }))}>
                    {purchaseLedgers.length === 0 && <option value="">Purchase Account</option>}
                    {purchaseLedgers.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Note (Serial No / Reason)</label>
                <input type="text" className="form-input" value={transferForm.note}
                  onChange={(e) => setTransferForm((p) => ({ ...p, note: e.target.value }))} placeholder="Optional" />
              </div>
              <div style={{ padding: '0.55rem 0.85rem', borderRadius: 8, background: 'var(--bg-secondary)', fontSize: '0.82rem', display: 'flex', justifyContent: 'space-between' }}>
                <span>Transfer Value (Rental Dr / Purchase Cr):</span>
                <strong>{formatCurrency((Number(transferForm.quantity) || 0) * (Number(transferForm.unitCost) || 0))}</strong>
              </div>
              <div className="flex gap-2 justify-end mt-4">
                <button type="button" className="btn btn-secondary" onClick={() => setShowTransfer(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  <Save size={15} /> {saving ? 'Transferring...' : 'Transfer to Rental'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showQuickPay && (
        <div className="modal-overlay" onClick={() => setShowQuickPay(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 560 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <h3 className="section-title" style={{ margin: 0 }}>Receive Rental Money (Cash &amp; Bank Dr → Rental Cr)</h3>
              <button type="button" className="icon-btn" onClick={() => setShowQuickPay(false)}><X size={18} /></button>
            </div>
            <div className="notice notice-info" style={{ fontSize: '0.8rem', padding: '0.5rem 0.75rem', marginBottom: '0.85rem' }}>
              Posts directly to <strong>Cash &amp; Bank (Dr)</strong> and <strong>Rental Account (Cr)</strong>. No separate ledger is created — complete customer details appear on the printed Receipt &amp; Cash Book.
            </div>
            <form onSubmit={handleQuickPay}>
              <div className="grid grid-cols-2 gap-4">
                <div className="form-group">
                  <label className="form-label">Customer Name *</label>
                  <input type="text" className="form-input" value={quickPayForm.customerName}
                    onChange={(e) => setQuickPayForm((p) => ({ ...p, customerName: e.target.value }))} placeholder="Full customer name" required autoFocus />
                </div>
                <div className="form-group">
                  <label className="form-label">Customer Phone</label>
                  <input type="text" className="form-input" value={quickPayForm.customerPhone}
                    onChange={(e) => setQuickPayForm((p) => ({ ...p, customerPhone: e.target.value }))} placeholder="Mobile / contact no." />
                </div>
                <div className="form-group" style={{ gridColumn: 'span 2' }}>
                  <label className="form-label">Customer Address</label>
                  <input type="text" className="form-input" value={quickPayForm.customerAddress}
                    onChange={(e) => setQuickPayForm((p) => ({ ...p, customerAddress: e.target.value }))} placeholder="Address printed on receipt" />
                </div>
                <div className="form-group">
                  <label className="form-label">Rented Hardware / Items</label>
                  <ComboInput className="form-input" value={quickPayForm.rentalItems} options={productOptions}
                    onChange={(e) => setQuickPayForm((p) => ({ ...p, rentalItems: e.target.value }))} placeholder="e.g. MacBook M3 Pro ×1" />
                </div>
                <div className="form-group">
                  <label className="form-label">Customer GSTIN (optional)</label>
                  <input type="text" className="form-input" value={quickPayForm.customerGstin}
                    onChange={(e) => setQuickPayForm((p) => ({ ...p, customerGstin: e.target.value }))} maxLength={15} placeholder="GSTIN" />
                </div>
                <div className="form-group">
                  <label className="form-label">Amount Received (₹) *</label>
                  <input type="number" min="0.01" step="0.01" className="form-input" value={quickPayForm.amount}
                    onChange={(e) => setQuickPayForm((p) => ({ ...p, amount: e.target.value }))} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Receipt Date *</label>
                  <input type="date" className="form-input" value={quickPayForm.date}
                    onChange={(e) => setQuickPayForm((p) => ({ ...p, date: e.target.value }))} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Contract / Month Ref</label>
                  <input type="text" className="form-input" value={quickPayForm.ref}
                    onChange={(e) => setQuickPayForm((p) => ({ ...p, ref: e.target.value }))} placeholder="e.g. Dec 2026 Rent" />
                </div>
                <div className="form-group">
                  <label className="form-label">Note</label>
                  <input type="text" className="form-input" value={quickPayForm.note}
                    onChange={(e) => setQuickPayForm((p) => ({ ...p, note: e.target.value }))} placeholder="Serial no, remarks..." />
                </div>
              </div>
              <div className="flex gap-2 justify-end mt-4">
                <button type="button" className="btn btn-secondary" onClick={() => setShowQuickPay(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  <Save size={15} /> {saving ? 'Saving...' : 'Save Rental Receipt'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showNew && (
        <div className="modal-overlay" onClick={() => setShowNew(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 680 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h3 className="section-title" style={{ margin: 0 }}>New Rental Customer Contract</h3>
              <button type="button" className="icon-btn" onClick={() => setShowNew(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleSaveContract}>
              <div className="grid grid-cols-2 gap-4">
                <div className="form-group">
                  <label className="form-label">Customer Name * (No ledger created)</label>
                  <ComboInput
                    className="form-input"
                    value={form.customerName}
                    options={customerOptions}
                    placeholder="Type customer name..."
                    onChange={(e) => pickCustomer(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Phone</label>
                  <input type="text" className="form-input" value={form.customerPhone} onChange={(e) => setForm((f) => ({ ...f, customerPhone: e.target.value }))} placeholder="Mobile / phone no." />
                </div>
                <div className="form-group">
                  <label className="form-label">Customer Address</label>
                  <input type="text" className="form-input" value={form.customerAddress} onChange={(e) => setForm((f) => ({ ...f, customerAddress: e.target.value }))} placeholder="Full address printed on receipts" />
                </div>
                <div className="form-group">
                  <label className="form-label">Customer GSTIN</label>
                  <input type="text" className="form-input" value={form.customerGstin} onChange={(e) => setForm((f) => ({ ...f, customerGstin: e.target.value }))} maxLength={15} placeholder="Optional GSTIN" />
                </div>
                <div className="form-group">
                  <label className="form-label">Start / 1st Invoice Date *</label>
                  <input type="date" className="form-input" value={form.startDate} onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Duration (Months) *</label>
                  <input type="number" min="1" max="60" className="form-input" value={form.months} onChange={(e) => setForm((f) => ({ ...f, months: e.target.value }))} required />
                </div>
              </div>

              <h4 style={{ marginTop: '1rem', marginBottom: '0.5rem', fontSize: '0.85rem', fontWeight: 600 }}>Rented Laptops / IT Peripherals</h4>
              {form.items.map((it, idx) => (
                <div key={idx} className="line-item-row" style={{ alignItems: 'flex-end' }}>
                  <div className="line-item-field" style={{ flex: 2 }}>
                    <label className="form-label">Item from Inventory *</label>
                    <ComboInput
                      className="form-input"
                      value={it.name}
                      options={productOptions}
                      placeholder="Select laptop / peripheral..."
                      onChange={(e) => updateItem(idx, 'name', e.target.value)}
                      required
                    />
                  </div>
                  <div className="line-item-field" style={{ width: 80 }}>
                    <label className="form-label">Qty</label>
                    <input type="number" min="1" className="form-input" value={it.quantity} onChange={(e) => updateItem(idx, 'quantity', e.target.value)} />
                  </div>
                  <div className="line-item-field" style={{ width: 120 }}>
                    <label className="form-label">Rent / Month (₹)</label>
                    <input type="number" min="0" className="form-input" value={it.monthlyRate} onChange={(e) => updateItem(idx, 'monthlyRate', e.target.value)} required />
                  </div>
                  {form.items.length > 1 && (
                    <button type="button" className="icon-btn icon-btn-red" onClick={() => setForm((f) => ({ ...f, items: f.items.filter((_, i) => i !== idx) }))}>
                      <X size={14} />
                    </button>
                  )}
                </div>
              ))}
              <button type="button" className="btn btn-secondary" style={{ fontSize: '0.78rem', marginBottom: '1rem' }}
                onClick={() => setForm((f) => ({ ...f, items: [...f.items, { name: '', productId: '', extProductId: '', quantity: 1, monthlyRate: '' }] }))}>
                <Plus size={14} /> Add Another Item
              </button>

              <div className="grid grid-cols-2 gap-4">
                <div className="form-group">
                  <label className="form-label">Amount Received Now (₹)</label>
                  <input type="number" min="0" step="0.01" className="form-input" value={form.initialPaidAmount}
                    onChange={(e) => setForm((f) => ({ ...f, initialPaidAmount: e.target.value }))}
                    placeholder="0 (Only received amt goes to Receipts)" />
                </div>
                <div className="form-group">
                  <label className="form-label">Notes</label>
                  <input type="text" className="form-input" value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Security deposit, serial nos, etc." />
                </div>
              </div>

              <div style={{ padding: '0.65rem 0.9rem', borderRadius: 8, background: 'var(--bg-secondary)', fontSize: '0.82rem', marginTop: '0.5rem', display: 'flex', justifyContent: 'space-between' }}>
                <span>Monthly Invoice: <strong>{formatCurrency(formMonthlyTotal)}/mo</strong></span>
                <span>Total Contract ({Math.max(1, parseInt(form.months, 10) || 1)} mo): <strong>{formatCurrency(formTotalInvoice)}</strong></span>
              </div>

              <div className="flex gap-2 justify-end mt-4">
                <button type="button" className="btn btn-secondary" onClick={() => setShowNew(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  <Save size={15} /> {saving ? 'Saving...' : 'Save Rental Contract'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {payModal && (
        <div className="modal-overlay" onClick={() => setPayModal(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <h3 className="section-title" style={{ margin: 0 }}>Record Rental Amount Received</h3>
              <button type="button" className="icon-btn" onClick={() => setPayModal(null)}><X size={18} /></button>
            </div>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: 0 }}>
              <strong>{payModal.rental.customerName}</strong> — Only the amount received here is added to ERP <strong>Receipts</strong> and <strong>Cash &amp; Bank Balance</strong>.
            </p>
            <form onSubmit={handleRecordPayment}>
              <div className="form-group">
                <label className="form-label">Amount Received (₹) *</label>
                <input type="number" min="0.01" step="0.01" className="form-input" value={payModal.amount}
                  onChange={(e) => setPayModal((p) => ({ ...p, amount: e.target.value }))} required autoFocus />
              </div>
              <div className="form-group">
                <label className="form-label">Receipt Date *</label>
                <input type="date" className="form-input" value={payModal.date}
                  onChange={(e) => setPayModal((p) => ({ ...p, date: e.target.value }))} required />
              </div>
              <div className="form-group">
                <label className="form-label">Note</label>
                <input type="text" className="form-input" value={payModal.note}
                  onChange={(e) => setPayModal((p) => ({ ...p, note: e.target.value }))} />
              </div>
              <div className="flex gap-2 justify-end mt-4">
                <button type="button" className="btn btn-secondary" onClick={() => setPayModal(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  <Save size={15} /> {saving ? 'Recording...' : 'Save Receipt'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
