import { useState } from 'react';
import { Search, FileSearch, UserCheck, CreditCard, FileText, MapPin, Wrench } from 'lucide-react';
import api from '../utils/api';
import { useSRNDevices } from '../hooks/useData';

export default function SRNDetails() {
  const [srnInput, setSrnInput] = useState('SRN-LC-1001');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const { data: allDevices = [] } = useSRNDevices();

  const lookupSRN = async (code) => {
    const query = (code || srnInput).trim();
    if (!query) return;
    setError('');
    setLoading(true);
    try {
      const { data } = await api.get(`/srn/lookup/${encodeURIComponent(query)}`);
      setResult(data);
    } catch (err) {
      setResult(null);
      setError(err.response?.data?.error || 'SRN not found');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">SRN Details</h1>
          <p className="page-subtitle">Lookup complete device lifecycle, customer KYC, agreements, payments, and maintenance by SRN</p>
        </div>
      </div>

      {/* SRN Lookup Card (no camera section) */}
      <div className="card" style={{ marginBottom: 20 }}>
        <h2 style={{ fontSize: 16, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
          <FileSearch size={18} color="#60a5fa" /> SRN Lookup
        </h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            lookupSRN(srnInput);
          }}
          style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}
        >
          <input
            value={srnInput}
            onChange={(e) => setSrnInput(e.target.value)}
            placeholder="Enter SRN or Serial Number (e.g. SRN-LC-1001)"
            style={{ flex: 1, minWidth: 260 }}
          />
          <button type="submit" className="btn btn-primary" disabled={loading}>
            <Search size={16} /> {loading ? 'Searching...' : 'Lookup SRN'}
          </button>
        </form>

        {allDevices.length > 0 && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12, alignItems: 'center' }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Quick Lookup:</span>
            {allDevices.slice(0, 6).map((d) => (
              <button
                key={d._id}
                type="button"
                className="btn btn-secondary"
                style={{ padding: '4px 10px', fontSize: 12 }}
                onClick={() => {
                  setSrnInput(d.srn);
                  lookupSRN(d.srn);
                }}
              >
                {d.srn}
              </button>
            ))}
          </div>
        )}

        {error && <p style={{ color: '#f87171', marginTop: 12, fontSize: 14 }}>{error}</p>}
      </div>

      {result && (
        <div style={{ display: 'grid', gap: 20 }}>
          {/* Device & Customer Row */}
          <div className="grid-2">
            <div className="card">
              <h3 style={{ fontSize: 15, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
                <MapPin size={16} color="#34d399" /> Device Overview
              </h3>
              <div style={{ display: 'grid', gap: 8, fontSize: 14 }}>
                <div><strong>SRN:</strong> <code style={{ color: '#60a5fa' }}>{result.device.srn}</code></div>
                <div><strong>Serial Number:</strong> {result.device.serialNumber || '—'}</div>
                <div><strong>Product:</strong> {result.device.productId?.name} ({result.device.productId?.sku})</div>
                <div><strong>Current Location:</strong> {result.device.currentLocation}</div>
                <div>
                  <strong>Status:</strong>{' '}
                  <span className="badge badge-info">{result.device.status}</span>{' '}
                  <span className="badge badge-purple">{result.device.condition}</span>
                </div>
              </div>
            </div>

            <div className="card">
              <h3 style={{ fontSize: 15, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
                <UserCheck size={16} color="#a78bfa" /> Assigned Customer & KYC
              </h3>
              {result.device.customerId ? (
                <div style={{ display: 'grid', gap: 8, fontSize: 14 }}>
                  <div><strong>Name:</strong> {result.device.customerId.name} ({result.device.customerId.company || 'Individual'})</div>
                  <div><strong>Contact:</strong> {result.device.customerId.phone} • {result.device.customerId.email}</div>
                  <div><strong>KYC:</strong> {result.device.customerId.kycType} — {result.device.customerId.kycNumber}</div>
                  <div>
                    <strong>KYC Status:</strong>{' '}
                    <span className={`badge ${result.device.customerId.kycStatus === 'VERIFIED' ? 'badge-success' : 'badge-warning'}`}>
                      {result.device.customerId.kycStatus}
                    </span>
                  </div>
                </div>
              ) : (
                <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>Not currently assigned to a customer.</p>
              )}
            </div>
          </div>

          {/* Agreements & Payments Row */}
          <div className="grid-2">
            <div className="card">
              <h3 style={{ fontSize: 15, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
                <FileText size={16} color="#fbbf24" /> Agreements ({result.agreements.length})
              </h3>
              {result.agreements.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No agreements linked to this SRN.</p>
              ) : (
                result.agreements.map((a) => (
                  <div key={a._id} style={{ padding: 10, background: 'var(--bg)', borderRadius: 8, marginBottom: 8, fontSize: 13 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <strong>{a.agreementNumber} ({a.type})</strong>
                      <span className="badge badge-info">{a.status}</span>
                    </div>
                    <div style={{ color: 'var(--text-muted)', marginTop: 4 }}>
                      ₹{a.monthlyAmount?.toLocaleString('en-IN')}/mo • Deposit: ₹{a.securityDeposit?.toLocaleString('en-IN')}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="card">
              <h3 style={{ fontSize: 15, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
                <CreditCard size={16} color="#34d399" /> Payments ({result.payments.length})
              </h3>
              {result.payments.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No payments linked to this SRN.</p>
              ) : (
                result.payments.map((p) => (
                  <div key={p._id} style={{ padding: 10, background: 'var(--bg)', borderRadius: 8, marginBottom: 8, fontSize: 13 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <strong>{p.invoiceNumber} ({p.method})</strong>
                      <span className={`badge ${p.status === 'PAID' ? 'badge-success' : 'badge-warning'}`}>{p.status}</span>
                    </div>
                    <div style={{ color: 'var(--text-muted)', marginTop: 4 }}>
                      Paid: ₹{p.paidAmount?.toLocaleString('en-IN')} / ₹{p.amount?.toLocaleString('en-IN')}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Maintenance History */}
          <div className="card">
            <h3 style={{ fontSize: 15, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Wrench size={16} color="#f87171" /> Maintenance History ({result.maintenance.length})
            </h3>
            {result.maintenance.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No maintenance records for this SRN.</p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Ticket</th>
                      <th>Type</th>
                      <th>Issue</th>
                      <th>Technician</th>
                      <th>Cost</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.maintenance.map((m) => (
                      <tr key={m._id}>
                        <td><code>{m.ticketNumber}</code></td>
                        <td>{m.serviceType}</td>
                        <td>{m.issue}</td>
                        <td>{m.technician}</td>
                        <td>₹{m.cost?.toLocaleString('en-IN')}</td>
                        <td><span className="badge badge-info">{m.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

