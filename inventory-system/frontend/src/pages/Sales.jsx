import { useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { useSales, useCreateSale, useUpdateSaleStatus, useCustomers, useProducts } from '../hooks/useData';

export default function Sales() {
  const [orderType, setOrderType] = useState('ALL');
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    orderType: 'SALE',
    customerId: '',
    productId: '',
    srn: '',
    quantity: 1,
    rentalMonths: 1,
    unitPrice: '',
    paymentStatus: 'PAID',
    notes: ''
  });

  const { data: orders = [], isLoading } = useSales({ orderType, search });
  const { data: customers = [] } = useCustomers();
  const { data: products = [] } = useProducts();
  const createSale = useCreateSale();
  const updateStatus = useUpdateSaleStatus();

  const handleProductChange = (pid) => {
    const prod = products.find((p) => p._id === pid);
    const defaultPrice =
      form.orderType === 'RENTAL' ? prod?.rentalPricePerMonth || 5000 : prod?.sellingPrice || 0;
    setForm((f) => ({ ...f, productId: pid, unitPrice: defaultPrice }));
  };

  const handleTypeChange = (type) => {
    const prod = products.find((p) => p._id === form.productId);
    const defaultPrice =
      type === 'RENTAL' ? prod?.rentalPricePerMonth || 5000 : prod?.sellingPrice || 0;
    setForm((f) => ({ ...f, orderType: type, unitPrice: prod ? defaultPrice : f.unitPrice }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const prod = products.find((p) => p._id === form.productId);
    if (!prod) return;

    await createSale.mutateAsync({
      orderType: form.orderType,
      customerId: form.customerId,
      srn: form.srn,
      rentalMonths: form.orderType === 'RENTAL' ? Number(form.rentalMonths) : 1,
      paymentStatus: form.paymentStatus,
      status: form.orderType === 'RENTAL' ? 'ACTIVE_RENTAL' : 'COMPLETED',
      notes: form.notes,
      items: [
        {
          productId: prod._id,
          name: prod.name,
          sku: prod.sku,
          quantity: Number(form.quantity),
          unitPrice: Number(form.unitPrice)
        }
      ]
    });
    setShowModal(false);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Sales & Laptop Rentals</h1>
          <p className="page-subtitle">Record normal hardware sales and monthly laptop/workstation rentals</p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => {
            const cId = form.customerId || customers[0]?._id || '';
            const p = products[0];
            setForm((f) => ({
              ...f,
              customerId: cId,
              productId: f.productId || p?._id || '',
              unitPrice: f.unitPrice || p?.sellingPrice || 0
            }));
            setShowModal(true);
          }}
        >
          <Plus size={16} /> New Sale / Rental
        </button>
      </div>

      <div className="card" style={{ marginBottom: 20, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ display: 'flex', gap: 6 }}>
          {['ALL', 'SALE', 'RENTAL'].map((t) => (
            <button
              key={t}
              className={`btn ${orderType === t ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '6px 14px', fontSize: 13 }}
              onClick={() => setOrderType(t)}
            >
              {t === 'ALL' ? 'All Orders' : t === 'SALE' ? 'Normal Sales' : 'Rentals'}
            </button>
          ))}
        </div>
        <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
          <Search size={16} style={{ position: 'absolute', left: 12, top: 11, color: 'var(--text-muted)' }} />
          <input
            placeholder="Search by Order # or SRN..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: '100%', paddingLeft: 36 }}
          />
        </div>
      </div>

      <div className="card">
        {isLoading ? (
          <p style={{ color: 'var(--text-muted)' }}>Loading sales & rentals...</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Type</th>
                  <th>Customer</th>
                  <th>Items & SRN</th>
                  <th>Total</th>
                  <th>Payment</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o._id}>
                    <td><code style={{ color: '#60a5fa', fontWeight: 600 }}>{o.orderNumber}</code></td>
                    <td>
                      <span className={`badge ${o.orderType === 'RENTAL' ? 'badge-purple' : 'badge-info'}`}>
                        {o.orderType}
                      </span>
                    </td>
                    <td>{o.customerId?.name || '—'}</td>
                    <td>
                      <div>{o.items?.map((i) => `${i.name} (x${i.quantity})`).join(', ')}</div>
                      {o.srn && <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>SRN: {o.srn}</div>}
                      {o.orderType === 'RENTAL' && (
                        <div style={{ fontSize: 11, color: '#a78bfa' }}>{o.rentalMonths} month(s)</div>
                      )}
                    </td>
                    <td style={{ fontWeight: 700 }}>₹{(o.totalAmount || 0).toLocaleString('en-IN')}</td>
                    <td>
                      <span className={`badge ${o.paymentStatus === 'PAID' ? 'badge-success' : 'badge-warning'}`}>
                        {o.paymentStatus}
                      </span>
                    </td>
                    <td>
                      <select
                        value={o.status}
                        onChange={(e) => updateStatus.mutate({ id: o._id, status: e.target.value })}
                        style={{ padding: '4px 8px', fontSize: 12 }}
                      >
                        <option value="CONFIRMED">CONFIRMED</option>
                        <option value="ACTIVE_RENTAL">ACTIVE_RENTAL</option>
                        <option value="RETURNED">RETURNED</option>
                        <option value="COMPLETED">COMPLETED</option>
                        <option value="CANCELLED">CANCELLED</option>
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
            <h2 style={{ marginBottom: 16, fontSize: 18 }}>New Sale or Rental Order</h2>
            <form onSubmit={handleSubmit} className="form-grid">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-field">
                  <label>Order Type</label>
                  <select value={form.orderType} onChange={(e) => handleTypeChange(e.target.value)}>
                    <option value="SALE">Normal Sale</option>
                    <option value="RENTAL">Laptop / Hardware Rental</option>
                  </select>
                </div>
                <div className="form-field">
                  <label>Customer</label>
                  <select value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })} required>
                    <option value="">Select customer...</option>
                    {customers.map((c) => (
                      <option key={c._id} value={c._id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="form-field">
                <label>Product</label>
                <select value={form.productId} onChange={(e) => handleProductChange(e.target.value)} required>
                  <option value="">Select product...</option>
                  {products.map((p) => (
                    <option key={p._id} value={p._id}>{p.name} ({p.sku})</option>
                  ))}
                </select>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
                <div className="form-field">
                  <label>Quantity</label>
                  <input type="number" min="1" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} required />
                </div>
                <div className="form-field">
                  <label>{form.orderType === 'RENTAL' ? 'Monthly Rent (₹)' : 'Unit Price (₹)'}</label>
                  <input type="number" value={form.unitPrice} onChange={(e) => setForm({ ...form, unitPrice: e.target.value })} required />
                </div>
                {form.orderType === 'RENTAL' ? (
                  <div className="form-field">
                    <label>Months</label>
                    <input type="number" min="1" value={form.rentalMonths} onChange={(e) => setForm({ ...form, rentalMonths: e.target.value })} required />
                  </div>
                ) : (
                  <div className="form-field">
                    <label>Payment</label>
                    <select value={form.paymentStatus} onChange={(e) => setForm({ ...form, paymentStatus: e.target.value })}>
                      <option value="PAID">PAID</option>
                      <option value="PARTIAL">PARTIAL</option>
                      <option value="PENDING">PENDING</option>
                    </select>
                  </div>
                )}
              </div>
              <div className="form-field">
                <label>Device SRN (for Laptop / Rental tracking)</label>
                <input value={form.srn} onChange={(e) => setForm({ ...form, srn: e.target.value })} placeholder="SRN-LC-1001" />
              </div>
              <div className="form-field">
                <label>Notes</label>
                <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={createSale.isPending}>Create Order</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

