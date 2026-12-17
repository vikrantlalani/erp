import { useState } from 'react';
import { Plus, Trash2, Search, Pencil } from 'lucide-react';
import { useProducts, useCreateProduct, useUpdateProduct, useDeleteProduct } from '../hooks/useData';

const PRODUCT_CATEGORIES = [
  'Hardware',
  'Laptop',
  'Monitor',
  'Storage',
  'RAM',
  'CPU',
  'GPU',
  'Peripherals',
  'Accessories',
  'Networking',
  'Software',
];

const emptyProductForm = () => ({
  name: '',
  category: 'Hardware',
  brand: '',
  model: '',
  barcode: '',
  costPrice: '',
  sellingPrice: '',
  rentalPricePerMonth: '',
  reorderLevel: 5,
  supplierName: ''
});

export default function Products() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyProductForm);

  const { data: products = [], isLoading } = useProducts({ search, category });
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();
  const deleteProduct = useDeleteProduct();

  const allCategories = [...new Set([...PRODUCT_CATEGORIES, ...products.map((p) => p.category).filter(Boolean)])];

  const openAdd = () => {
    setEditingId(null);
    setForm(emptyProductForm());
    setShowModal(true);
  };

  const openEdit = (p) => {
    setEditingId(p._id);
    setForm({
      name: p.name || '',
      category: p.category || 'Hardware',
      brand: p.brand || 'Lalani',
      model: p.model || 'Standard',
      barcode: p.barcode || '',
      costPrice: String(p.costPrice ?? 0),
      sellingPrice: String(p.sellingPrice ?? 0),
      rentalPricePerMonth: String(p.rentalPricePerMonth ?? ''),
      reorderLevel: p.reorderLevel ?? 5,
      supplierName: p.supplierName || ''
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const payload = {
      name: form.name,
      category: form.category || 'Hardware',
      brand: form.brand || 'Lalani',
      model: form.model || 'Standard',
      barcode: form.barcode || '',
      costPrice: Number(form.costPrice) || 0,
      sellingPrice: Number(form.sellingPrice) || 0,
      rentalPricePerMonth: Number(form.rentalPricePerMonth) || 0,
      reorderLevel: Number(form.reorderLevel) || 0,
      supplierName: form.supplierName || ''
    };
    if (editingId) {
      await updateProduct.mutateAsync({ id: editingId, ...payload });
    } else {
      await createProduct.mutateAsync(payload);
    }
    setShowModal(false);
    setEditingId(null);
    setForm(emptyProductForm());
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Products Catalog</h1>
          <p className="page-subtitle">Manage hardware SKUs, barcodes, and pricing</p>
        </div>
        <button className="btn btn-primary" onClick={openAdd}>
          <Plus size={16} /> Add Product
        </button>
      </div>

      <div className="card" style={{ marginBottom: 20, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
          <Search size={16} style={{ position: 'absolute', left: 12, top: 11, color: 'var(--text-muted)' }} />
          <input
            placeholder="Search by name, SKU, brand, barcode..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: '100%', paddingLeft: 36 }}
          />
        </div>
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All Categories</option>
          {allCategories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      <div className="card">
        {isLoading ? (
          <p style={{ color: 'var(--text-muted)' }}>Loading products...</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Barcode</th>
                  <th>Cost</th>
                  <th>Selling</th>
                  <th>Rent / Mo</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p._id}>
                    <td>
                      <code style={{ color: '#60a5fa', fontSize: 12 }}>{p.sku}</code>
                    </td>
                    <td>
                      <div style={{ fontWeight: 500 }}>{p.name}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {p.brand} • {p.model}
                      </div>
                    </td>
                    <td>
                      <span className="badge badge-purple">{p.category}</span>
                    </td>
                    <td>{p.barcode || '—'}</td>
                    <td>₹{p.costPrice?.toLocaleString('en-IN')}</td>
                    <td>₹{p.sellingPrice?.toLocaleString('en-IN')}</td>
                    <td>{p.rentalPricePerMonth ? `₹${p.rentalPricePerMonth.toLocaleString('en-IN')}/mo` : '—'}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          className="btn btn-secondary"
                          style={{ padding: '5px 10px' }}
                          title="Edit Product / Category"
                          onClick={() => openEdit(p)}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          className="btn btn-danger"
                          style={{ padding: '5px 10px' }}
                          title="Delete Product"
                          onClick={() => deleteProduct.mutate(p._id)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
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
            <h2 style={{ marginBottom: 16, fontSize: 18 }}>{editingId ? 'Edit Product & Category' : 'Add New Product'}</h2>
            <form onSubmit={handleSubmit} className="form-grid">
              <div className="form-field">
                <label>Product Name</label>
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-field">
                  <label>Category</label>
                  <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                    {allCategories.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label>Brand</label>
                  <input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} required />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-field">
                  <label>Model</label>
                  <input value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} required />
                </div>
                <div className="form-field">
                  <label>Barcode</label>
                  <input value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 12 }}>
                <div className="form-field">
                  <label>Cost Price (₹)</label>
                  <input
                    type="number"
                    value={form.costPrice}
                    onChange={(e) => setForm({ ...form, costPrice: e.target.value })}
                    required
                  />
                </div>
                <div className="form-field">
                  <label>Selling Price (₹)</label>
                  <input
                    type="number"
                    value={form.sellingPrice}
                    onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })}
                    required
                  />
                </div>
                <div className="form-field">
                  <label>Rent / Mo (₹)</label>
                  <input
                    type="number"
                    value={form.rentalPricePerMonth}
                    onChange={(e) => setForm({ ...form, rentalPricePerMonth: e.target.value })}
                    placeholder="0"
                  />
                </div>
                <div className="form-field">
                  <label>Reorder Level</label>
                  <input
                    type="number"
                    value={form.reorderLevel}
                    onChange={(e) => setForm({ ...form, reorderLevel: e.target.value })}
                  />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
                <button type="button" className="btn btn-secondary" onClick={() => { setShowModal(false); setEditingId(null); }}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={createProduct.isPending || updateProduct.isPending}>
                  {(createProduct.isPending || updateProduct.isPending) ? 'Saving...' : (editingId ? 'Save Changes' : 'Create Product')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

