import { useState } from 'react';
import { useLedger } from '../hooks/useData';

export default function Ledger() {
  const [filter, setFilter] = useState('ALL');
  const { data, isLoading } = useLedger();

  const summary = data?.summary || {};
  const entries = (data?.entries || []).filter((e) => filter === 'ALL' || e.category === filter);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Purchase & Sales Ledger</h1>
          <p className="page-subtitle">Unified debit/credit accounting of supplier purchases, normal sales, and rental income</p>
        </div>
        <select value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="ALL">All Transactions</option>
          <option value="SALE">Normal Sales (Credit)</option>
          <option value="RENTAL">Rental Income (Credit)</option>
          <option value="PURCHASE">Supplier Purchases (Debit)</option>
        </select>
      </div>

      <div className="grid-4" style={{ marginBottom: 24 }}>
        <div className="card">
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Normal Sales (Credit)</div>
          <div style={{ fontSize: 24, fontWeight: 700, color: '#34d399', marginTop: 6 }}>
            +₹{(summary.totalSales || 0).toLocaleString('en-IN')}
          </div>
        </div>
        <div className="card">
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Rental Income (Credit)</div>
          <div style={{ fontSize: 24, fontWeight: 700, color: '#a78bfa', marginTop: 6 }}>
            +₹{(summary.totalRentals || 0).toLocaleString('en-IN')}
          </div>
        </div>
        <div className="card">
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Supplier Purchases (Debit)</div>
          <div style={{ fontSize: 24, fontWeight: 700, color: '#f87171', marginTop: 6 }}>
            -₹{(summary.totalPurchases || 0).toLocaleString('en-IN')}
          </div>
        </div>
        <div className="card">
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Net Ledger Balance</div>
          <div style={{ fontSize: 24, fontWeight: 700, color: (summary.netBalance || 0) >= 0 ? '#34d399' : '#f87171', marginTop: 6 }}>
            ₹{(summary.netBalance || 0).toLocaleString('en-IN')}
          </div>
        </div>
      </div>

      <div className="card">
        {isLoading ? (
          <p style={{ color: 'var(--text-muted)' }}>Loading ledger...</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Ref #</th>
                  <th>Category</th>
                  <th>Party</th>
                  <th>Description</th>
                  <th>Debit / Credit</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((e, i) => (
                  <tr key={`${e.id}-${i}`}>
                    <td style={{ fontSize: 12 }}>{new Date(e.date).toLocaleDateString()}</td>
                    <td><code style={{ color: '#60a5fa' }}>{e.reference}</code></td>
                    <td>
                      <span className={`badge ${e.category === 'PURCHASE' ? 'badge-danger' : e.category === 'RENTAL' ? 'badge-purple' : 'badge-success'}`}>
                        {e.category}
                      </span>
                    </td>
                    <td>{e.party}</td>
                    <td style={{ fontSize: 13 }}>{e.description}</td>
                    <td style={{ fontWeight: 700, color: e.type === 'CREDIT' ? '#34d399' : '#f87171' }}>
                      {e.type === 'CREDIT' ? '+' : '-'}₹{e.amount.toLocaleString('en-IN')}
                    </td>
                    <td><span className="badge badge-info">{e.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

