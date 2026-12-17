import { useState } from 'react';
import { Plus } from 'lucide-react';
import { usePayments, useCreatePayment, useUpdatePaymentStatus, useCustomers } from '../hooks/useData';

export default function Payments() {
  const [statusFilter, setStatusFilter] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    customerId: '',
    srn: '',
    amount: '',
    paidAmount: 0,
    method: 'UPI',
    status: 'PENDING',
    transactionId: '',
    notes: ''
  });

  const { data: payments = [], isLoading } = usePayments(statusFilter);
  const { data: customers = [] } = useCustomers();
  const createPayment = useCreatePayment();
  const updateStatus = useUpdatePaymentStatus();

  const handleSubmit = async (e) => {
    e.preventDefault();
    await createPayment.mutateAsync({
      ...form,
      amount: Number(form.amount),
      paidAmount: Number(form.paidAmount)
    });
    setShowModal(false);
    setForm({ customerId: '', srn: '', amount: '', paidAmount: 0, method: 'UPI', status: 'PENDING', transactionId: '', notes: '' });
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Payment Details</h1>
          <p className="page-subtitle">Invoices, UPI/NEFT/Card transactions, and payment status tracking</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All Statuses</option>
            <option value="PAID">PAID</option>
            <option value="PARTIAL">PARTIAL</option>
            <option value="PENDING">PENDING</option>
            <option value="OVERDUE">OVERDUE</option>
          </select>
          <button
            className="btn btn-primary"
            onClick={() => {
              if (!form.customerId && customers[0]) setForm((f) => ({ ...f, customerId: customers[0]._id }));
              setShowModal(true);
            }}
          >
            <Plus size={16} /> Record Payment
          </button>
        </div>
      </div>

      <div className="card">
        {isLoading ? (
          <p style={{ color: 'var(--text-muted)' }}>Loading payments...</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Type / Order #</th>
                  <th>Customer</th>
                  <th>SRN</th>
                  <th>Method</th>
                  <th>Paid / Total</th>
                  <th>Transaction ID</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p._id}>
                    <td><code style={{ color: '#60a5fa' }}>{p.invoiceNumber}</code></td>
                    <td>
                      <span className={`badge ${p.paymentFor === 'RENTAL' ? 'badge-purple' : 'badge-info'}`} style={{ marginRight: 6 }}>
                        {p.paymentFor || 'SALE'}
                      </span>
                      <code style={{ fontSize: 11 }}>{p.orderNumber || ''}</code>
                    </td>
                    <td>{p.customerId?.name || '—'}</td>
                    <td>{p.srn || '—'}</td>
                    <td><span className="badge badge-purple">{p.method}</span></td>
                    <td>
                      ₹{p.paidAmount?.toLocaleString('en-IN')} / <strong>₹{p.amount?.toLocaleString('en-IN')}</strong>
                    </td>
                    <td>{p.transactionId || '—'}</td>
                    <td>
                      <select
                        value={p.status}
                        onChange={(e) => updateStatus.mutate({ id: p._id, status: e.target.value })}
                        style={{ padding: '4px 8px', fontSize: 12 }}
                      >
                        <option value="PAID">PAID</option>
                        <option value="PARTIAL">PARTIAL</option>
                        <option value="PENDING">PENDING</option>
                        <option value="OVERDUE">OVERDUE</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <h2 style={{ marginBottom: 16, fontSize: 18 }}>Record Payment / Invoice</h2>
            <form onSubmit={handleSubmit} className="form-grid">
              <div className="form-field">
                <label>Customer</label>
                <select value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })} required>
                  <option value="">Select customer...</option>
                  {customers.map((c) => (
                    <option key={c._id} value={c._id}>{c.name} ({c.company || c.phone})</option>
                  ))}
                </select>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-field">
                  <label>SRN (Optional)</label>
                  <input value={form.srn} onChange={(e) => setForm({ ...form, srn: e.target.value })} placeholder="SRN-LC-1001" />
                </div>
                <div className="form-field">
                  <label>Payment Method</label>
                  <select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}>
                    <option value="UPI">UPI</option>
                    <option value="NEFT">NEFT</option>
                    <option value="Card">Card</option>
                    <option value="Cash">Cash</option>
                    <option value="EMI">EMI</option>
                  </select>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
                <div className="form-field">
                  <label>Total Amount (₹)</label>
                  <input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
                </div>
                <div className="form-field">
                  <label>Paid Amount (₹)</label>
                  <input type="number" value={form.paidAmount} onChange={(e) => setForm({ ...form, paidAmount: e.target.value })} />
                </div>
                <div className="form-field">
                  <label>Status</label>
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    <option value="PENDING">PENDING</option>
                    <option value="PARTIAL">PARTIAL</option>
                    <option value="PAID">PAID</option>
                    <option value="OVERDUE">OVERDUE</option>
                  </select>
                </div>
              </div>
              <div className="form-field">
                <label>Transaction ID</label>
                <input value={form.transactionId} onChange={(e) => setForm({ ...form, transactionId: e.target.value })} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={createPayment.isPending}>Save Payment</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

