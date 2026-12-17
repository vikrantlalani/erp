import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  Boxes,
  TrendingUp,
  ShoppingCart,
  BarChart3,
  FileSearch,
  CreditCard,
  UserCheck,
  FileText,
  MapPin,
  Wrench,
  BookOpen,
  Bell,
  LogOut,
  Cpu,
  ArrowLeftRight
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const NAV_ITEMS = [
  { to: '/', label: '1. Dashboard', icon: LayoutDashboard },
  { to: '/products', label: '2. Products', icon: Package },
  { to: '/inventory', label: '3. Inventory', icon: Boxes },
  { to: '/sales', label: '4. Sales & Rentals', icon: TrendingUp },
  { to: '/srn', label: '5. SRN Details', icon: FileSearch },
  { to: '/customers', label: '6. Customer & KYC', icon: UserCheck },
  { to: '/payments', label: '7. Payment Details', icon: CreditCard },
  { to: '/purchase-history', label: '8. Purchase History', icon: ShoppingCart },
  { to: '/agreements', label: '9. Agreements', icon: FileText },
  { to: '/tracking', label: '10. Device Tracking', icon: MapPin },
  { to: '/maintenance', label: '11. Maintenance', icon: Wrench },
  { to: '/ledger', label: '12. Purchase & Sales Ledger', icon: BookOpen },
  { to: '/analytics', label: '13. Business Analytics', icon: BarChart3 }
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [alerts, setAlerts] = useState([]);
  const [showAlerts, setShowAlerts] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      {/* Sidebar */}
      <aside
        style={{
          width: 250,
          background: 'var(--surface)',
          borderRight: '1px solid var(--border)',
          display: 'flex',
          flexDirection: 'column',
          padding: 16,
          flexShrink: 0
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', marginBottom: 24 }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <Cpu size={20} color="#fff" />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 15 }}>Lalani Computers</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Inventory & Sales CRM</div>
          </div>
        </div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1 }}>
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              style={({ isActive }) => ({
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '10px 12px',
                borderRadius: 8,
                fontSize: 14,
                fontWeight: isActive ? 600 : 400,
                background: isActive ? 'rgba(59, 130, 246, 0.15)' : 'transparent',
                color: isActive ? '#60a5fa' : 'var(--text-muted)'
              })}
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        {/* User Profile */}
        <div
          style={{
            borderTop: '1px solid var(--border)',
            paddingTop: 14,
            marginTop: 14,
            display: 'flex',
            flexDirection: 'column',
            gap: 10
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: '50%',
                background: 'var(--surface-2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: 14,
                color: '#60a5fa'
              }}
            >
              {(user?.name || 'A')[0].toUpperCase()}
            </div>
            <div style={{ overflow: 'hidden' }}>
              <div style={{ fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                {user?.name || 'Admin'}
              </div>
              <span className="badge badge-info" style={{ fontSize: 10, padding: '1px 7px', textTransform: 'uppercase' }}>
                {user?.role || 'admin'}
              </span>
            </div>
          </div>
          <button className="btn btn-secondary" onClick={handleLogout} style={{ width: '100%', justifyContent: 'center' }}>
            <LogOut size={15} /> Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <header
          style={{
            height: 58,
            borderBottom: '1px solid var(--border)',
            background: 'var(--surface)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 24px',
            position: 'relative'
          }}
        >
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            Fort Store • Lalani Computers
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                if (window.parent && window.parent !== window) {
                  window.parent.postMessage({ type: 'lalani-switch-mode', mode: 'financing' }, '*');
                } else {
                  window.location.href = 'http://localhost:47371';
                }
              }}
              style={{ padding: '6px 12px' }}
              title="Switch back to Lalani Financing ERP"
            >
              <ArrowLeftRight size={15} />
              <span>Financing ERP</span>
            </button>

            <div style={{ position: 'relative' }}>
            <button
              className="btn btn-secondary"
              onClick={() => setShowAlerts(!showAlerts)}
              style={{ padding: '6px 12px', position: 'relative' }}
            >
              <Bell size={16} />
              <span>Alerts</span>
              {alerts.length > 0 && (
                <span className="badge badge-danger" style={{ padding: '1px 6px', fontSize: 11 }}>
                  {alerts.length}
                </span>
              )}
            </button>

            {showAlerts && (
              <div
                className="card"
                style={{
                  position: 'absolute',
                  right: 0,
                  top: 44,
                  width: 320,
                  zIndex: 50,
                  boxShadow: '0 10px 30px rgba(0,0,0,0.4)'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                  <strong style={{ fontSize: 13 }}>Stock Alerts</strong>
                  <button
                    onClick={() => setAlerts([])}
                    style={{ background: 'none', border: 'none', color: 'var(--primary)', fontSize: 12 }}
                  >
                    Clear
                  </button>
                </div>
                {alerts.length === 0 ? (
                  <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>No stock alerts.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 240, overflowY: 'auto' }}>
                    {alerts.map((a, idx) => (
                      <div key={idx} style={{ fontSize: 12, padding: 8, background: 'var(--bg)', borderRadius: 8 }}>
                        <div style={{ fontWeight: 600, color: '#f87171' }}>Low Stock: {a.productName || a.productId}</div>
                        <div style={{ color: 'var(--text-muted)' }}>
                          {a.locationName} — Qty: {a.quantity} (Min: {a.minStock})
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
            </div>
          </div>
        </header>

        <main style={{ flex: 1, padding: 24, overflowY: 'auto' }}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}

