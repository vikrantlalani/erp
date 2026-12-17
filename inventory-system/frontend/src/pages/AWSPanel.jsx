import { useState } from 'react';
import { Play, Mail, UploadCloud } from 'lucide-react';
import api from '../utils/api';

export default function AWSPanel() {
  const [output, setOutput] = useState(null);
  const [loading, setLoading] = useState(false);

  const runAction = async (fn) => {
    setLoading(true);
    try {
      const data = await fn();
      setOutput(data);
    } catch (err) {
      setOutput({ error: err.response?.data?.error || err.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">AWS & Automation Panel</h1>
          <p className="page-subtitle">Trigger Lambda functions, S3 pre-signed URLs, and email drip sequences</p>
        </div>
      </div>

      <div className="grid-4" style={{ marginBottom: 24 }}>
        <div className="card">
          <h3 style={{ fontSize: 15, marginBottom: 8 }}>Low-Stock Lambda</h3>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 14 }}>
            Scans low-stock items and auto-creates a PO draft.
          </p>
          <button
            className="btn btn-primary"
            disabled={loading}
            onClick={() => runAction(() => api.post('/aws/lambda/low-stock').then((r) => r.data))}
          >
            <Play size={15} /> Trigger Low-Stock
          </button>
        </div>

        <div className="card">
          <h3 style={{ fontSize: 15, marginBottom: 8 }}>Nightly Report Lambda</h3>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 14 }}>
            Generates daily inventory, leads, and PO summary.
          </p>
          <button
            className="btn btn-primary"
            disabled={loading}
            onClick={() => runAction(() => api.post('/aws/lambda/nightly').then((r) => r.data))}
          >
            <Play size={15} /> Trigger Nightly Report
          </button>
        </div>

        <div className="card">
          <h3 style={{ fontSize: 15, marginBottom: 8 }}>S3 Pre-Signed URL</h3>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 14 }}>
            Generate a temporary S3 upload URL for product images.
          </p>
          <button
            className="btn btn-secondary"
            disabled={loading}
            onClick={() =>
              runAction(() => api.get('/aws/presigned-url?productId=demo&filename=gpu.jpg').then((r) => r.data))
            }
          >
            <UploadCloud size={15} /> Get S3 URL
          </button>
        </div>

        <div className="card">
          <h3 style={{ fontSize: 15, marginBottom: 8 }}>Email Drip Sequence</h3>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 14 }}>
            Send next follow-up step to eligible CRM leads.
          </p>
          <button
            className="btn btn-secondary"
            disabled={loading}
            onClick={() => runAction(() => api.post('/emails/trigger-drip').then((r) => r.data))}
          >
            <Mail size={15} /> Run Email Drip
          </button>
        </div>
      </div>

      {output && (
        <div className="card">
          <h2 style={{ fontSize: 15, marginBottom: 10 }}>Execution Response</h2>
          <pre
            style={{
              background: 'var(--bg)',
              padding: 14,
              borderRadius: 8,
              overflowX: 'auto',
              fontSize: 12,
              color: '#34d399'
            }}
          >
            {JSON.stringify(output, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}

