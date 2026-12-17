import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useMaintenance, useCreateMaintenance, useUpdateMaintenanceStatus } from '../hooks/useData';

export default function Maintenance() {
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    srn: '',
    deviceName: '',
    serviceType: 'REPAIR',
    issue: '',
    resolution: '',
    technician: 'Lalani Tech Team',
    cost: 0,
    lastMaintenanceDate: '',
    customerRequested: false,
    requestNotes: '',
    priority: 'MEDIUM'
  });

  const { data: records = [], isLoading } = useMaintenance({ status: statusFilter });
  const createRecord = useCreateMaintenance();
  const updateStatus = useUpdateMaintenanceStatus();

  const handleSubmit = async (e) => {
    e.preventDefault();
    await createRecord.mutateAsync({
      ...form,
      cost: Number(form.cost || 0),
      lastMaintenanceDate: form.lastMaintenanceDate || null
    });
    setShowModal(false);
    setForm({
      srn: '',
      deviceName: '',
      serviceType: 'REPAIR',
      issue: '',
      resolution: '',
      technician: 'Lalani Tech Team',
      cost: 0,
      lastMaintenanceDate: '',
      customerRequested: false,
      requestNotes: '',
      priority: 'MEDIUM'
    });
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Maintenance History</h1>
          <p className="page-subtitle">Service tickets, preventive maintenance, upgrades, and repair logs</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="ALL">All Statuses</option>
            <option value="OPEN">OPEN</option>
            <option value="IN_PROGRESS">IN_PROGRESS</option>
            <option value="COMPLETED">COMPLETED</option>
          </select>
          <button className="btn btn-primary" onClick={() => setShowModal(true)}>
            <Plus size={16} /> Log Service Ticket
          </button>
        </div>
      </div>

      <div className="card">
        {isLoading ? (
          <p style={{ color: 'var(--text-muted)' }}>Loading maintenance history...</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Ticket</th>
                  <th>SRN / Device</th>
                  <th>Source</th>
                  <th>Last Maintenance</th>
                  <th>Issue & Request Notes</th>
                  <th>Technician</th>
                  <th>Cost</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r) => (
                  <tr key={r._id}>
                    <td>
                      <code style={{ color: '#60a5fa' }}>{r.ticketNumber}</code>
                      <div><span className="badge badge-purple" style={{ fontSize: 10 }}>{r.serviceType}</span></div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{r.srn}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{r.deviceName}</div>
                    </td>
                    <td>
                      {r.customerRequested ? (
                        <span className="badge badge-danger">CUSTOMER REQUEST</span>
                      ) : (
                        <span className="badge badge-info">INTERNAL</span>
                      )}
                    </td>
                    <td style={{ fontSize: 12 }}>
                      {r.lastMaintenanceDate ? new Date(r.lastMaintenanceDate).toLocaleDateString() : 'First Service'}
                    </td>
                    <td>
                      <div style={{ fontSize: 13 }}>{r.issue}</div>
                      {r.requestNotes && <div style={{ fontSize: 12, color: '#fbbf24' }}>Customer Note: {r.requestNotes}</div>}
                      {r.resolution && <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Fix: {r.resolution}</div>}
                    </td>
                    <td>{r.technician}</td>
                    <td>₹{(r.cost || 0).toLocaleString('en-IN')}</td>
                    <td>
                      <select
                        value={r.status}
                        onChange={(e) => updateStatus.mutate({ id: r._id, status: e.target.value })}
                        style={{ padding: '4px 8px', fontSize: 12 }}
                      >
                        <option value="OPEN">OPEN</option>
                        <option value="IN_PROGRESS">IN_PROGRESS</option>
                        <option value="COMPLETED">COMPLETED</option>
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
            <h2 style={{ marginBottom: 16, fontSize: 18 }}>Log Maintenance Ticket</h2>
            <form onSubmit={handleSubmit} className="form-grid">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-field">
                  <label>SRN</label>
                  <input value={form.srn} onChange={(e) => setForm({ ...form, srn: e.target.value })} placeholder="SRN-LC-1001" required />
                </div>
                <div className="form-field">
                  <label>Service Type</label>
                  <select value={form.serviceType} onChange={(e) => setForm({ ...form, serviceType: e.target.value })}>
                    <option value="REPAIR">REPAIR</option>
                    <option value="PREVENTIVE">PREVENTIVE</option>
                    <option value="UPGRADE">UPGRADE</option>
                    <option value="WARRANTY">WARRANTY</option>
                  </select>
                </div>
              </div>
              <div className="form-field">
                <label>Device Name</label>
                <input value={form.deviceName} onChange={(e) => setForm({ ...form, deviceName: e.target.value })} required />
              </div>
              <div className="form-field">
                <label>Issue Description</label>
                <textarea rows={2} value={form.issue} onChange={(e) => setForm({ ...form, issue: e.target.value })} required />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-field">
                  <label>Technician</label>
                  <input value={form.technician} onChange={(e) => setForm({ ...form, technician: e.target.value })} />
                </div>
                <div className="form-field">
                  <label>Last Maintenance Date</label>
                  <input type="date" value={form.lastMaintenanceDate} onChange={(e) => setForm({ ...form, lastMaintenanceDate: e.target.value })} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, alignItems: 'center' }}>
                <div className="form-field">
                  <label>Cost (₹)</label>
                  <input type="number" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} />
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, marginTop: 18 }}>
                  <input
                    type="checkbox"
                    checked={form.customerRequested}
                    onChange={(e) => setForm({ ...form, customerRequested: e.target.checked })}
                  />
                  Raised by Customer
                </label>
              </div>
              {form.customerRequested && (
                <div className="form-field">
                  <label>Customer Request Details</label>
                  <input value={form.requestNotes} onChange={(e) => setForm({ ...form, requestNotes: e.target.value })} placeholder="Customer complaint or request note..." />
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={createRecord.isPending}>Save Ticket</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

