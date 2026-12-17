import { Package, AlertTriangle, TrendingUp, Wrench, IndianRupee } from 'lucide-react';
import { useDashboard, useLowStock, useSales } from '../hooks/useData';

export default function Dashboard() {
  const { data: stats, isLoading } = useDashboard();
  const { data: lowStock = [] } = useLowStock();
  const { data: sales = [] } = useSales();

  if (isLoading) return <p style={{ color: 'var(--text-muted)' }}>Loading dashboard...</p>;

  const cards = [
    {
      label: 'Inventory & Catalog',
      value: `${stats?.totalProducts ?? 0} SKUs`,
      sub: `${stats?.totalUnits ?? 0} units • ₹${(stats?.totalInventoryValue ?? 0).toLocaleString('en-IN')}`,
      icon: Package,
      color: '#3b82f6'
    },
    {
      label: 'Normal Sales Revenue',
      value: `₹${(stats?.totalSalesRevenue ?? 0).toLocaleString('en-IN')}`,
      sub: `${stats?.openPOs ?? 0} open supplier POs`,
      icon: IndianRupee,
      color: '#10b981'
    },
    {
      label: 'Laptop Rental Revenue',
      value: `₹${(stats?.totalRentalRevenue ?? 0).toLocaleString('en-IN')}`,
      sub: `${stats?.activeRentals ?? 0} active rentals`,
      icon: TrendingUp,
      color: '#8b5cf6'
    },
    {
      label: 'Alerts & Maintenance',
      value: `${stats?.lowStockCount ?? 0} Low Stock`,
      sub: `${stats?.customerMaintRequests ?? 0} customer service requests`,
      icon: stats?.customerMaintRequests > 0 ? Wrench : AlertTriangle,
      color: '#ef4444'
    }
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">Real-time overview of inventory, low-stock alerts, and sales pipeline</p>
        </div>
      </div>

      <div className="grid-4" style={{ marginBottom: 24 }}>
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>{c.label}</span>
                <Icon size={18} color={c.color} />
              </div>
              <div style={{ fontSize: 26, fontWeight: 700 }}>{c.value}</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>{c.sub}</div>
            </div>
          );
        })}
      </div>

      <div className="grid-2">
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
            <AlertTriangle size={18} color="#f87171" />
            <h2 style={{ fontSize: 16, fontWeight: 600 }}>Low Stock Items</h2>
          </div>
          {lowStock.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>All inventory levels are healthy.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Location</th>
                    <th>Qty</th>
                    <th>Min</th>
                  </tr>
                </thead>
                <tbody>
                  {lowStock.map((item) => (
                    <tr key={item._id}>
                      <td>{item.productId?.name || 'Unknown'}</td>
                      <td>{item.locationName}</td>
                      <td>
                        <span className="badge badge-danger">{item.quantity}</span>
                      </td>
                      <td>{item.minStock}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
            <TrendingUp size={18} color="#60a5fa" />
            <h2 style={{ fontSize: 16, fontWeight: 600 }}>Recent Sales & Rentals</h2>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Type</th>
                  <th>Customer</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {sales.slice(0, 5).map((s) => (
                  <tr key={s._id}>
                    <td><code style={{ color: '#60a5fa' }}>{s.orderNumber}</code></td>
                    <td>
                      <span className={`badge ${s.orderType === 'RENTAL' ? 'badge-purple' : 'badge-info'}`}>
                        {s.orderType}
                      </span>
                    </td>
                    <td>{s.customerId?.name || '—'}</td>
                    <td>₹{(s.totalAmount || 0).toLocaleString('en-IN')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

