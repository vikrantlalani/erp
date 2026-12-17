import { useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { useCustomers, useCreateCustomer, useUpdateCustomerKYC } from '../hooks/useData';

export default function Customers() {
  const [search, setSearch] = useState('');
  const [kycStatus, setKycStatus] = useState('ALL');
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    company: '',
    gstin: '',
    address: '',
    kycType: 'Aadhaar',
    kycNumber: '',
    kycStatus: 'PENDING'
  });

  const { data: customers = [], isLoading } = useCustomers({ search, kycStatus });
  const createCustomer = useCreateCustomer();
  const updateKYC = useUpdateCustomerKYC();

  const handleSubmit = async (e) => {
    e.preventDefault();
    await createCustomer.mutateAsync(form);
    setShowModal(false);
    setForm({ name: '', email: '', phone: '', company: '', gstin: '', address: '', kycType: 'Aadhaar', kycNumber: '', kycStatus: 'PENDING' });
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Customer Details & KYC</h1>
          <p className="page-subtitle">Manage customer profiles, GSTIN, and KYC verification status</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>
          <Plus size={16} /> Add Customer
        </button>
      </div>

      <div className="card" style={{ marginBottom: 20, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
          <Search size={16} style={{ position: 'absolute', left: 12, top: 11, color: 'var(--text-muted)' }} />
          <input
            placeholder="Search customers by name, email, company, phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: '100%', paddingLeft: 36 }}
          />
        </div>
        <select value={kycStatus} onChange={(e) => setKycStatus(e.target.value)}>
          <option value="ALL">All KYC Statuses</option>
          <option value="VERIFIED">VERIFIED</option>
          <option value="PENDING">PENDING</option>
          <option value="REJECTED">REJECTED</option>
        </select>
      </div>

      <div className="card">
        {isLoading ? (
          <p style={{ color: 'var(--text-muted)' }}>Loading customers...</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Contact</th>
                  <th>GSTIN / Address</th>
                  <th>KYC Document</th>
                  <th>KYC Status</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c._id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{c.name}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{c.company || 'Individual'}</div>
                    </td>
                    <td>
                      <div style={{ fontSize: 13 }}>{c.email}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{c.phone}</div>
                    </td>
                    <td>
                      <div style={{ fontSize: 12 }}>{c.gstin || 'No GSTIN'}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{c.address || '—'}</div>
                    </td>
                    <td>
                      <div style={{ fontSize: 13 }}>{c.kycType}</div>
                      <code style={{ fontSize: 12, color: '#60a5fa' }}>{c.kycNumber || '—'}</code>
                    </td>
                    <td>
                      <select
                        value={c.kycStatus}
                        onChange={(e) => updateKYC.mutate({ id: c._id, kycStatus: e.target.value })}
                        style={{ padding: '4px 8px', fontSize: 12 }}
                      >
                        <option value="PENDING">PENDING</option>
                        <option value="VERIFIED">VERIFIED</option>
                        <option value="REJECTED">REJECTED</option>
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
            <h2 style={{ marginBottom: 16, fontSize: 18 }}>Add Customer & KYC</h2>
            <form onSubmit={handleSubmit} className="form-grid">
              <div className="form-field">
                <label>Full Name</label>
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-field">
                  <label>Email</label>
                  <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
                </div>
                <div className="form-field">
                  <label>Phone</label>
                  <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-field">
                  <label>Company</label>
                  <input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
                </div>
                <div className="form-field">
                  <label>GSTIN</label>
                  <input value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} />
                </div>
              </div>
              <div className="form-field">
                <label>Address</label>
                <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-field">
                  <label>KYC Document Type</label>
                  <select value={form.kycType} onChange={(e) => setForm({ ...form, kycType: e.target.value })}>
                    <option value="Aadhaar">Aadhaar</option>
                    <option value="PAN">PAN</option>
                    <option value="GST Certificate">GST Certificate</option>
                    <option value="Passport">Passport</option>
                  </select>
                </div>
                <div className="form-field">
                  <label>KYC Number</label>
                  <input value={form.kycNumber} onChange={(e) => setForm({ ...form, kycNumber: e.target.value })} />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={createCustomer.isPending}>Save Customer</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

