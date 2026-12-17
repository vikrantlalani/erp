import { useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { useInventory, useProducts, useAdjustInventory, useSetRentalAllocation } from '../hooks/useData';

export default function Inventory() {
  const [showModal, setShowModal] = useState(false);
  const [rentalEdit, setRentalEdit] = useState(null); // { productId, name, total, rentalQuantity }
  const [form, setForm] = useState({
    productId: '',
    locationId: 'store-fort',
    quantity: 5,
    movementType: 'IN',
    reason: 'Restock',
    rentalQuantity: ''
  });

  const { data: items = [], isLoading } = useInventory('store-fort');
  const { data: products = [] } = useProducts();
  const adjust = useAdjustInventory();
  const setRental = useSetRentalAllocation();

  const handleAdjust = async (e) => {
    e.preventDefault();
    const payload = {
      productId: form.productId,
      locationId: form.locationId,
      quantity: Number(form.quantity),
      movementType: form.movementType,
      reason: form.reason
    };
    if (form.rentalQuantity !== '' && form.rentalQuantity !== null) {
      payload.rentalQuantity = Number(form.rentalQuantity);
    }
    await adjust.mutateAsync(payload);
    setShowModal(false);
    setForm((f) => ({ ...f, rentalQuantity: '' }));
  };

  const handleSaveRental = async (e) => {
    e.preventDefault();
    if (!rentalEdit) return;
    await setRental.mutateAsync({
      productId: rentalEdit.productId,
      locationId: 'store-fort',
      rentalQuantity: Number(rentalEdit.rentalQuantity) || 0
    });
    setRentalEdit(null);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Fort Store Inventory</h1>
          <p className="page-subtitle">Real-time stock tracking for Lalani Computers — Fort Store</p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => {
            if (!form.productId && products[0]) setForm((f) => ({ ...f, productId: products[0]._id }));
            setShowModal(true);
          }}
        >
          <SlidersHorizontal size={16} /> Adjust Stock
        </button>
      </div>

      <div className="card">
        {isLoading ? (
          <p style={{ color: 'var(--text-muted)' }}>Loading inventory...</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>SKU</th>
                  <th>Location</th>
                  <th>Total Stock</th>
                  <th>For Sale</th>
                  <th>For Rental</th>
                  <th>Min Stock</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const isLow = item.quantity <= item.minStock;
                  const rentalQty = Math.min(item.quantity, Number(item.rentalQuantity) || 0);
                  const saleQty = Math.max(0, item.quantity - rentalQty);
                  return (
                    <tr key={item._id}>
                      <td style={{ fontWeight: 500 }}>{item.productId?.name || 'Unknown'}</td>
                      <td>
                        <code style={{ color: '#60a5fa', fontSize: 12 }}>{item.productId?.sku}</code>
                      </td>
                      <td>{item.locationName}</td>
                      <td style={{ fontWeight: 700 }}>{item.quantity}</td>
                      <td>{saleQty}</td>
                      <td>
                        <span className="badge badge-purple">{rentalQty}</span>
                      </td>
                      <td>{item.minStock}</td>
                      <td>
                        <span className={`badge ${isLow ? 'badge-danger' : 'badge-success'}`}>
                          {isLow ? 'LOW STOCK' : 'HEALTHY'}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          style={{ padding: '4px 10px', fontSize: 12 }}
                          onClick={() => setRentalEdit({
                            productId: item.productId?._id,
                            name: item.productId?.name || 'Product',
                            total: item.quantity,
                            rentalQuantity: rentalQty
                          })}
                        >
                          Set Rental Qty
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <h2 style={{ marginBottom: 16, fontSize: 18 }}>Adjust Stock Level</h2>
            <form onSubmit={handleAdjust} className="form-grid">
              <div className="form-field">
                <label>Product</label>
                <select
                  value={form.productId}
                  onChange={(e) => setForm({ ...form, productId: e.target.value })}
                  required
                >
                  <option value="">Select product...</option>
                  {products.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name} ({p.sku})
                    </option>
                  ))}
                </select>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-field">
                  <label>Store</label>
                  <input value="Fort Store" disabled />
                </div>
                <div className="form-field">
                  <label>Movement Type</label>
                  <select value={form.movementType} onChange={(e) => setForm({ ...form, movementType: e.target.value })}>
                    <option value="IN">Stock IN (+)</option>
                    <option value="OUT">Stock OUT (-)</option>
                    <option value="ADJUST">Set Exact (=)</option>
                  </select>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 2fr', gap: 12 }}>
                <div className="form-field">
                  <label>Quantity</label>
                  <input
                    type="number"
                    value={form.quantity}
                    onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                    required
                  />
                </div>
                <div className="form-field">
                  <label>Rental Basis Qty</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="Keep current"
                    value={form.rentalQuantity}
                    onChange={(e) => setForm({ ...form, rentalQuantity: e.target.value })}
                  />
                </div>
                <div className="form-field">
                  <label>Reason</label>
                  <input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={adjust.isPending}>
                  {adjust.isPending ? 'Updating...' : 'Apply Adjustment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {rentalEdit && (
        <div className="modal-backdrop">
          <div className="modal-box" style={{ maxWidth: 420 }}>
            <h2 style={{ marginBottom: 8, fontSize: 18 }}>Allocate Stock for Rental Basis</h2>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 16 }}>
              {rentalEdit.name} • Total Available Stock: <strong>{rentalEdit.total}</strong>
            </p>
            <form onSubmit={handleSaveRental} className="form-grid">
              <div className="form-field">
                <label>No. of Stock for Rental Basis (0 – {rentalEdit.total})</label>
                <input
                  type="number"
                  min="0"
                  max={rentalEdit.total}
                  value={rentalEdit.rentalQuantity}
                  onChange={(e) => setRentalEdit((prev) => ({ ...prev, rentalQuantity: e.target.value }))}
                  required
                />
              </div>
              <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: 0 }}>
                For Sale: <strong>{Math.max(0, rentalEdit.total - (Number(rentalEdit.rentalQuantity) || 0))}</strong> units · For Rental: <strong>{Math.min(rentalEdit.total, Math.max(0, Number(rentalEdit.rentalQuantity) || 0))}</strong> units
              </p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setRentalEdit(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={setRental.isPending}>
                  {setRental.isPending ? 'Saving...' : 'Save Rental Stock'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

