import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useAgreements, useCreateAgreement, useUpdateAgreementStatus, useCustomers } from '../hooks/useData';

export default function Agreements() {
  const [statusFilter, setStatusFilter] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    customerId: '',
    srn: '',
    type: 'RENTAL',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 180 * 86400000).toISOString().slice(0, 10),
    monthlyAmount: '',
    securityDeposit: '',
    terms: ''
  });

  const { data: agreements = [], isLoading } = useAgreements(statusFilter);
  const { data: customers = [] } = useCustomers();
  const createAgreement = useCreateAgreement();
  const updateStatus = useUpdateAgreementStatus();

  const handleSubmit = async (e) => {
    e.preventDefault();
    await createAgreement.mutateAsync({
      ...form,
      monthlyAmount: Number(form.monthlyAmount || 0),
      securityDeposit: Number(form.securityDeposit || 0)
    });
    setShowModal(false);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Agreements</h1>
          <p className="page-subtitle">Rental, Lease, AMC, and Sales contracts linked to customers and SRNs</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All Statuses</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="EXPIRING_SOON">EXPIRING_SOON</option>
            <option value="EXPIRED">EXPIRED</option>
            <option value="TERMINATED">TERMINATED</option>
          </select>
          <button
            className="btn btn-primary"
            onClick={() => {
              if (!form.customerId && customers[0]) setForm((f) => ({ ...f, customerId: customers[0]._id }));
              setShowModal(true);
            }}
          >
            <Plus size={16} /> New Agreement
          </button>
        </div>
      </div>

      <div className="card">
        {isLoading ? (
          <p style={{ color: 'var(--text-muted)' }}>Loading agreements...</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Agreement #</th>
                  <th>Customer</th>
                  <th>Order # / SRN</th>
                  <th>Type</th>
                  <th>Term</th>
                  <th>Monthly / Deposit</th>
                  <th>Signed</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {agreements.map((a) => (
                  <tr key={a._id}>
                    <td><code style={{ color: '#60a5fa' }}>{a.agreementNumber}</code></td>
                    <td>{a.customerId?.name || '—'}</td>
                    <td>
                      <div><code>{a.orderNumber || '—'}</code></div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{a.srn}</div>
                    </td>
                    <td><span className="badge badge-purple">{a.type}</span></td>
                    <td style={{ fontSize: 12 }}>
                      {new Date(a.startDate).toLocaleDateString()} → {new Date(a.endDate).toLocaleDateString()}
                    </td>
                    <td>
                      ₹{a.monthlyAmount?.toLocaleString('en-IN')}/mo
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        Deposit: ₹{a.securityDeposit?.toLocaleString('en-IN')}
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${a.signedByCustomer !== false ? 'badge-success' : 'badge-warning'}`}>
                        {a.signedByCustomer !== false ? 'SIGNED' : 'PENDING'}
                      </span>
                    </td>
                    <td>
                      <select
                        value={a.status}
                        onChange={(e) => updateStatus.mutate({ id: a._id, status: e.target.value })}
                        style={{ padding: '4px 8px', fontSize: 12 }}
                      >
                        <option value="ACTIVE">ACTIVE</option>
                        <option value="EXPIRING_SOON">EXPIRING_SOON</option>
                        <option value="EXPIRED">EXPIRED</option>
                        <option value="TERMINATED">TERMINATED</option>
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
            <h2 style={{ marginBottom: 16, fontSize: 18 }}>Create Agreement</h2>
            <form onSubmit={handleSubmit} className="form-grid">
              <div className="form-field">
                <label>Customer</label>
                <select value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })} required>
                  <option value="">Select customer...</option>
                  {customers.map((c) => (
                    <option key={c._id} value={c._id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-field">
                  <label>SRN</label>
                  <input value={form.srn} onChange={(e) => setForm({ ...form, srn: e.target.value })} placeholder="SRN-LC-1001" required />
                </div>
                <div className="form-field">
                  <label>Type</label>
                  <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                    <option value="RENTAL">RENTAL</option>
                    <option value="LEASE">LEASE</option>
                    <option value="AMC">AMC</option>
                    <option value="SALE">SALE</option>
                  </select>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-field">
                  <label>Start Date</label>
                  <input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} required />
                </div>
                <div className="form-field">
                  <label>End Date</label>
                  <input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} required />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-field">
                  <label>Monthly Amount (₹)</label>
                  <input type="number" value={form.monthlyAmount} onChange={(e) => setForm({ ...form, monthlyAmount: e.target.value })} />
                </div>
                <div className="form-field">
                  <label>Security Deposit (₹)</label>
                  <input type="number" value={form.securityDeposit} onChange={(e) => setForm({ ...form, securityDeposit: e.target.value })} />
                </div>
              </div>
              <div className="form-field">
                <label>Terms</label>
                <textarea rows={2} value={form.terms} onChange={(e) => setForm({ ...form, terms: e.target.value })} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={createAgreement.isPending}>Create Agreement</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

