import { useEffect, useState } from 'react';
import { ShieldCheck, Keyboard, Database, FileSpreadsheet, HardDrive } from 'lucide-react';
import { getProfile } from '../store';
import WhatsNew from './WhatsNew';
import ProblemLog from './ProblemLog';
import PageHeader from './PageHeader';
import { SafePrivateSection } from './SafePrivateNote';

const TALLY_KEYS = [
  ['Alt+L', 'Open Ledgers (Accounts, Dr/Cr Statements & Create Ledger)'],
  ['F4', 'Cash & Bank Ledger (Contra & Accounts)'],
  ['F6', 'Receipts Voucher (Customer Payments)'],
  ['F7', 'Expenses & Payments'],
  ['F8 / Ctrl+N', 'New Sales Invoice / Quotation / Challan'],
  ['F9', 'Purchase Bills & Suppliers'],
  ['F10', 'Financial Reports (P&L, Balance Sheet, Stock)'],
  ['Ctrl+K', 'Quick Search (jump to any screen, party or bill)'],
  ['Ctrl+B', 'Collapse or expand sidebar menu'],
  ['Ctrl+/', 'Keyboard shortcuts popup'],
];

export default function SupportView() {
  const [businessName, setBusinessName] = useState('Lalani Computers');
  const [version, setVersion] = useState('');

  useEffect(() => {
    getProfile().then((p) => { if (p?.businessName?.trim()) setBusinessName(p.businessName.trim()); }).catch(() => {});
    fetch('/api/version').then((r) => r.json()).then((d) => { if (d?.current) setVersion(d.current); }).catch(() => {});
  }, []);

  const card = { padding: '1.25rem 1.5rem' };

  return (
    <div className="dashboard-container">
      <PageHeader
        title="About Lalani ERP"
        subtitle={`Financial & GST accounting workspace for ${businessName}`}
        meta={version ? `v${version}` : undefined}
      />

      <div className="glass-panel" style={{ ...card, marginBottom: '1.25rem', display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
        <ShieldCheck size={28} style={{ color: 'var(--primary)', flexShrink: 0, marginTop: 2 }} />
        <div>
          <h3 style={{ margin: '0 0 0.4rem', fontSize: '1.05rem' }}>Lalani ERP — Local &amp; Offline Financial Records</h3>
          <p style={{ margin: 0, color: 'var(--text-secondary)', lineHeight: 1.6, maxWidth: '72ch' }}>
            All invoices, purchase bills, stock items, cash &amp; bank ledgers, GST returns, and financial reports for <b>{businessName}</b> are stored locally on this computer. Works offline with automatic daily backups and Tally-style keyboard navigation.
          </p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
        <div className="glass-panel" style={card}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700, marginBottom: '0.35rem' }}>
            <Database size={18} style={{ color: 'var(--primary)' }} /> Ledgers &amp; Vouchers
          </div>
          <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            Sales invoices, quotations, challans, credit notes, purchase bills, receipts, expenses, and cash/bank transfers.
          </p>
        </div>
        <div className="glass-panel" style={card}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700, marginBottom: '0.35rem' }}>
            <FileSpreadsheet size={18} style={{ color: 'var(--primary)' }} /> GST &amp; Tally Ready
          </div>
          <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            GSTR-1 &amp; GSTR-3B JSON exports, GSTR-2B matching, TDS/TCS reports, Balance Sheet, P&amp;L, and Tally XML import.
          </p>
        </div>
        <div className="glass-panel" style={card}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700, marginBottom: '0.35rem' }}>
            <HardDrive size={18} style={{ color: 'var(--primary)' }} /> Local Backups
          </div>
          <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            Daily automatic snapshots plus full ZIP and JSON export/import in Settings → Data &amp; Backups.
          </p>
        </div>
      </div>

      <div className="glass-panel" style={{ ...card, marginBottom: '1.25rem' }}>
        <h3 style={{ margin: '0 0 0.75rem', fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Keyboard size={18} style={{ color: 'var(--primary)' }} /> Tally-Style Quick Keys
        </h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '0.5rem 1.5rem' }}>
          {TALLY_KEYS.map(([key, desc]) => (
            <div key={key} style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', padding: '0.35rem 0', borderBottom: '1px solid var(--border-color)', fontSize: '0.84rem' }}>
              <kbd className="erp-kbd">{key}</kbd>
              <span style={{ color: 'var(--text-secondary)' }}>{desc}</span>
            </div>
          ))}
        </div>
      </div>

      <SafePrivateSection style={{ marginBottom: '1.25rem' }} />

      <WhatsNew />

      <ProblemLog />
    </div>
  );
}
