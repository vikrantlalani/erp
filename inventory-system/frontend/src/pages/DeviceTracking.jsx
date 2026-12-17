import { useState } from 'react';
import { Plus, MapPin } from 'lucide-react';
import { useSRNDevices, useCreateSRN, useTrackDevice, useProducts, useCustomers } from '../hooks/useData';

export default function DeviceTracking() {
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [orderSearch, setOrderSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [trackTarget, setTrackTarget] = useState(null);
  const [trackForm, setTrackForm] = useState({ currentLocation: '', status: 'IN_STOCK', condition: 'GOOD', notes: '' });
  const [form, setForm] = useState({
    srn: '',
    serialNumber: '',
    orderNumber: '',
    productId: '',
    customerId: '',
    currentLocation: 'Fort Store',
    status: 'IN_STOCK',
    condition: 'NEW'
  });

  const { data: devices = [], isLoading } = useSRNDevices({ status: statusFilter, search: orderSearch });
  const { data: products = [] } = useProducts();
  const { data: customers = [] } = useCustomers();
  const createSRN = useCreateSRN();
  const trackDevice = useTrackDevice();

  const handleCreate = async (e) => {
    e.preventDefault();
    await createSRN.mutateAsync(form);
    setShowAdd(false);
    setForm({ srn: '', serialNumber: '', orderNumber: '', productId: '', customerId: '', currentLocation: 'Fort Store', status: 'IN_STOCK', condition: 'NEW' });
  };

  const handleTrack = async (e) => {
    e.preventDefault();
    await trackDevice.mutateAsync({ id: trackTarget._id, ...trackForm });
    setTrackTarget(null);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Device Tracking</h1>
          <p className="page-subtitle">Track hardware assets by SRN, location, condition, and deployment history</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="ALL">All Statuses</option>
            <option value="IN_STOCK">IN_STOCK</option>
            <option value="DEPLOYED">DEPLOYED</option>
            <option value="IN_TRANSIT">IN_TRANSIT</option>
            <option value="UNDER_REPAIR">UNDER_REPAIR</option>
          </select>
          <button
            className="btn btn-primary"
            onClick={() => {
              if (!form.productId && products[0]) setForm((f) => ({ ...f, productId: products[0]._id }));
              setShowAdd(true);
            }}
          >
            <Plus size={16} /> Register SRN
          </button>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 20, display: 'flex', gap: 12, alignItems: 'center' }}>
        <input
          placeholder="Type Order No (e.g. RNT-2026-101) or SRN to track device..."
          value={orderSearch}
          onChange={(e) => setOrderSearch(e.target.value)}
          style={{ flex: 1 }}
        />
      </div>

      <div className="card">
        {isLoading ? (
          <p style={{ color: 'var(--text-muted)' }}>Loading tracked devices...</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>SRN / Serial</th>
                  <th>Order #</th>
                  <th>Product</th>
                  <th>Current Location</th>
                  <th>Assigned To</th>
                  <th>Condition</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {devices.map((d) => (
                  <tr key={d._id}>
                    <td>
                      <code style={{ color: '#60a5fa', fontWeight: 600 }}>{d.srn}</code>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{d.serialNumber || '—'}</div>
                    </td>
                    <td><code style={{ color: '#a78bfa' }}>{d.orderNumber || '—'}</code></td>
                    <td>{d.productId?.name || '—'}</td>
                    <td>{d.currentLocation}</td>
                    <td>{d.customerId?.name || 'In Warehouse'}</td>
                    <td><span className="badge badge-purple">{d.condition}</span></td>
                    <td>
                      <span className={`badge ${d.status === 'DEPLOYED' ? 'badge-success' : d.status === 'UNDER_REPAIR' ? 'badge-danger' : 'badge-info'}`}>
                        {d.status}
                      </span>
                    </td>
                    <td>
                      <button
                        className="btn btn-secondary"
                        style={{ padding: '4px 10px', fontSize: 12 }}
                        onClick={() => {
                          setTrackTarget(d);
                          setTrackForm({
                            currentLocation: d.currentLocation,
                            status: d.status,
                            condition: d.condition,
                            notes: ''
                          });
                        }}
                      >
                        <MapPin size={13} /> Update
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showAdd && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <h2 style={{ marginBottom: 16, fontSize: 18 }}>Register New Device SRN</h2>
            <form onSubmit={handleCreate} className="form-grid">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-field">
                  <label>SRN Code</label>
                  <input value={form.srn} onChange={(e) => setForm({ ...form, srn: e.target.value })} placeholder="SRN-LC-1004" required />
                </div>
                <div className="form-field">
                  <label>Serial Number</label>
                  <input value={form.serialNumber} onChange={(e) => setForm({ ...form, serialNumber: e.target.value })} />
                </div>
              </div>
              <div className="form-field">
                <label>Product</label>
                <select value={form.productId} onChange={(e) => setForm({ ...form, productId: e.target.value })} required>
                  <option value="">Select product...</option>
                  {products.map((p) => (
                    <option key={p._id} value={p._id}>{p.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label>Assign Customer (Optional)</label>
                <select value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })}>
                  <option value="">None (In Stock)</option>
                  {customers.map((c) => (
                    <option key={c._id} value={c._id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label>Current Location</label>
                <input value={form.currentLocation} onChange={(e) => setForm({ ...form, currentLocation: e.target.value })} required />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowAdd(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={createSRN.isPending}>Register</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {trackTarget && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <h2 style={{ marginBottom: 12, fontSize: 18 }}>Update Tracking — {trackTarget.srn}</h2>
            <form onSubmit={handleTrack} className="form-grid">
              <div className="form-field">
                <label>Location</label>
                <input value={trackForm.currentLocation} onChange={(e) => setTrackForm({ ...trackForm, currentLocation: e.target.value })} required />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-field">
                  <label>Status</label>
                  <select value={trackForm.status} onChange={(e) => setTrackForm({ ...trackForm, status: e.target.value })}>
                    <option value="IN_STOCK">IN_STOCK</option>
                    <option value="DEPLOYED">DEPLOYED</option>
                    <option value="IN_TRANSIT">IN_TRANSIT</option>
                    <option value="UNDER_REPAIR">UNDER_REPAIR</option>
                  </select>
                </div>
                <div className="form-field">
                  <label>Condition</label>
                  <select value={trackForm.condition} onChange={(e) => setTrackForm({ ...trackForm, condition: e.target.value })}>
                    <option value="NEW">NEW</option>
                    <option value="GOOD">GOOD</option>
                    <option value="NEEDS_SERVICE">NEEDS_SERVICE</option>
                    <option value="DAMAGED">DAMAGED</option>
                  </select>
                </div>
              </div>
              <div className="form-field">
                <label>Movement Notes</label>
                <input value={trackForm.notes} onChange={(e) => setTrackForm({ ...trackForm, notes: e.target.value })} placeholder="Dispatched via courier / returned to warehouse" />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setTrackTarget(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Update</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

