import { useState } from 'react';
import { Plus, MessageSquarePlus } from 'lucide-react';
import { useLeads, useCreateLead, useUpdateLeadStage, useAddLeadNote } from '../hooks/useData';

const STAGES = ['NEW', 'CONTACTED', 'QUALIFIED', 'PROPOSAL', 'WON', 'LOST'];

export default function Leads() {
  const [stageFilter, setStageFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [noteTarget, setNoteTarget] = useState(null);
  const [noteText, setNoteText] = useState('');
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    company: '',
    estimatedBudget: 100000,
    source: 'Website'
  });

  const { data: leads = [], isLoading } = useLeads({
    stage: stageFilter === 'ALL' ? '' : stageFilter,
    search
  });
  const createLead = useCreateLead();
  const updateStage = useUpdateLeadStage();
  const addNote = useAddLeadNote();

  const handleCreate = async (e) => {
    e.preventDefault();
    await createLead.mutateAsync({ ...form, estimatedBudget: Number(form.estimatedBudget) });
    setShowModal(false);
    setForm({ name: '', email: '', phone: '', company: '', estimatedBudget: 100000, source: 'Website' });
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!noteTarget || !noteText.trim()) return;
    await addNote.mutateAsync({ id: noteTarget._id, text: noteText });
    setNoteText('');
    setNoteTarget(null);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Lead CRM Pipeline</h1>
          <p className="page-subtitle">Automated lead scoring, stage transitions, and follow-up notes</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>
          <Plus size={16} /> Add Lead
        </button>
      </div>

      <div className="card" style={{ marginBottom: 20, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <input
          placeholder="Search leads by name, email, company..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ flex: 1, minWidth: 220 }}
        />
        <select value={stageFilter} onChange={(e) => setStageFilter(e.target.value)}>
          <option value="ALL">All Stages</option>
          {STAGES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      <div className="card">
        {isLoading ? (
          <p style={{ color: 'var(--text-muted)' }}>Loading leads...</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Lead</th>
                  <th>Contact</th>
                  <th>Source</th>
                  <th>Budget</th>
                  <th>Score</th>
                  <th>Stage</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody>
                {leads.map((lead) => (
                  <tr key={lead._id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{lead.name}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{lead.company || 'Individual'}</div>
                    </td>
                    <td>
                      <div style={{ fontSize: 13 }}>{lead.email}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{lead.phone}</div>
                    </td>
                    <td>
                      <span className="badge badge-purple">{lead.source}</span>
                    </td>
                    <td>₹{(lead.estimatedBudget || 0).toLocaleString('en-IN')}</td>
                    <td>
                      <span className={`badge ${lead.score >= 70 ? 'badge-success' : lead.score >= 45 ? 'badge-warning' : 'badge-info'}`}>
                        {lead.score}/100
                      </span>
                    </td>
                    <td>
                      <select
                        value={lead.stage}
                        onChange={(e) => updateStage.mutate({ id: lead._id, stage: e.target.value })}
                        style={{ padding: '4px 8px', fontSize: 12 }}
                      >
                        {STAGES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <button
                        className="btn btn-secondary"
                        style={{ padding: '4px 10px', fontSize: 12 }}
                        onClick={() => setNoteTarget(lead)}
                      >
                        <MessageSquarePlus size={14} /> {lead.notes?.length || 0}
                      </button>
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
            <h2 style={{ marginBottom: 16, fontSize: 18 }}>New CRM Lead</h2>
            <form onSubmit={handleCreate} className="form-grid">
              <div className="form-field">
                <label>Full Name</label>
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-field">
                  <label>Email</label>
                  <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
                </div>
                <div className="form-field">
                  <label>Phone</label>
                  <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-field">
                  <label>Company</label>
                  <input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
                </div>
                <div className="form-field">
                  <label>Estimated Budget (₹)</label>
                  <input
                    type="number"
                    value={form.estimatedBudget}
                    onChange={(e) => setForm({ ...form, estimatedBudget: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-field">
                <label>Source</label>
                <select value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })}>
                  <option value="Website">Website</option>
                  <option value="WhatsApp">WhatsApp</option>
                  <option value="Walk-in">Walk-in</option>
                  <option value="Referral">Referral</option>
                  <option value="Instagram">Instagram</option>
                </select>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={createLead.isPending}>
                  Create Lead
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {noteTarget && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <h2 style={{ marginBottom: 12, fontSize: 18 }}>Notes — {noteTarget.name}</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 200, overflowY: 'auto', marginBottom: 16 }}>
              {(noteTarget.notes || []).length === 0 ? (
                <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No notes yet.</p>
              ) : (
                noteTarget.notes.map((n, i) => (
                  <div key={i} style={{ background: 'var(--bg)', padding: 10, borderRadius: 8, fontSize: 13 }}>
                    <div>{n.text}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                      {n.author} • {new Date(n.createdAt).toLocaleString()}
                    </div>
                  </div>
                ))
              )}
            </div>
            <form onSubmit={handleAddNote} className="form-grid">
              <textarea
                rows={3}
                placeholder="Add follow-up note..."
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                required
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setNoteTarget(null)}>
                  Close
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Note
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

