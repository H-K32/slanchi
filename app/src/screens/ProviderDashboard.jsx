import { useState } from 'react';
import { fetchProviderReports, updateProviderReport } from '../api.js';
import ErrorBanner from '../components/ErrorBanner.jsx';

const STATUS_OPTIONS = [
  { value: 'received', label: 'Received' },
  { value: 'in_review', label: 'In review' },
  { value: 'replied', label: 'Replied' },
];

export default function ProviderDashboard() {
  const [providerKey, setProviderKey] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [savingCode, setSavingCode] = useState(null);
  const [savedCode, setSavedCode] = useState(null);

  async function loadReports(keyToUse = providerKey) {
    setError(null);
    setLoading(true);
    try {
      const { ok, status, data } = await fetchProviderReports(keyToUse.trim());
      if (status === 401) {
        setError('Invalid provider key. Please check and try again.');
        setUnlocked(false);
      } else if (ok) {
        setReports(data);
        setUnlocked(true);
        const nextDrafts = {};
        for (const r of data) {
          nextDrafts[r.case_code] = {
            status: r.status,
            reply: r.reply ?? '',
          };
        }
        setDrafts(nextDrafts);
      } else {
        setError('Could not load reports. Please try again.');
      }
    } catch {
      setError('Could not reach the server. Please check your connection.');
    } finally {
      setLoading(false);
    }
  }

  function updateDraft(caseCode, field, value) {
    setSavedCode(null);
    setDrafts(prev => ({
      ...prev,
      [caseCode]: {
        ...prev[caseCode],
        [field]: value,
      },
    }));
  }

  async function handleSave(caseCode) {
    const draft = drafts[caseCode];
    if (!draft) return;
    setError(null);
    setSavingCode(caseCode);
    setSavedCode(null);
    try {
      const { ok, status, data } = await updateProviderReport(
        providerKey.trim(),
        caseCode,
        { status: draft.status, reply: draft.reply || null },
      );
      if (status === 401) {
        setError('Provider session unauthorized. Please sign in again.');
        setUnlocked(false);
      } else if (ok) {
        setReports(prev => prev.map(r => (r.case_code === caseCode ? data : r)));
        setSavedCode(caseCode);
      } else {
        setError('Could not save update. Your reply is kept below.');
      }
    } catch {
      setError('Could not reach the server. Your reply is kept below.');
    } finally {
      setSavingCode(null);
    }
  }

  return (
    <div className="page">
      <div className="demo-banner">
        <strong>Provider Dashboard (Demo)</strong> — Separate from the survivor calculator app.
      </div>

      {!unlocked ? (
        <div className="card">
          <h2>Provider sign in</h2>
          <input
            type="text"
            placeholder="Enter PROVIDER_DEMO_KEY"
            value={providerKey}
            onChange={e => setProviderKey(e.target.value)}
            aria-label="Provider key"
          />
          <button
            className="btn-primary"
            style={{ marginTop: 10 }}
            onClick={() => loadReports()}
            disabled={!providerKey.trim() || loading}
          >
            {loading ? 'Loading…' : 'Open dashboard'}
          </button>
        </div>
      ) : (
        <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span><strong>{reports.length}</strong> report{reports.length === 1 ? '' : 's'}</span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn-secondary" onClick={() => loadReports()} disabled={loading}>
              {loading ? 'Refreshing…' : 'Refresh'}
            </button>
            <button
              className="btn-secondary"
              onClick={() => {
                setUnlocked(false);
                setReports([]);
                setProviderKey('');
              }}
            >
              Lock
            </button>
          </div>
        </div>
      )}

      <ErrorBanner message={error} />

      {unlocked && reports.length === 0 && (
        <div className="card">
          <p className="muted">No reports submitted yet.</p>
        </div>
      )}

      {unlocked && reports.map(r => {
        const draft = drafts[r.case_code] ?? { status: r.status, reply: r.reply ?? '' };
        return (
          <div key={r.case_code} className="card">
            <div className="status-row">
              <strong>{r.case_code}</strong>
              <span className={`status-pill status-${r.status}`}>
                {STATUS_OPTIONS.find(o => o.value === r.status)?.label ?? r.status}
              </span>
            </div>

            <p className="muted" style={{ marginTop: 6 }}>
              Types: {r.types.join(', ')} · Needs: {r.needs.join(', ')}
            </p>
            <p className="muted">
              Region: {r.region} · Receiver: {r.receiver}
              {r.under_18 ? ' · Under 18' : ''}
              {r.has_evidence ? ' · Has evidence' : ''}
            </p>
            {r.when && <p className="muted">When: {r.when}</p>}
            {r.where && <p className="muted">Where: {r.where}</p>}
            {r.details && <p style={{ marginTop: 6 }}>{r.details}</p>}
            <p className="muted" style={{ marginTop: 6 }}>
              Contact: {r.contact ?? 'Anonymous'}
            </p>

            <div style={{ marginTop: 10 }}>
              <label className="muted" htmlFor={`status-${r.case_code}`}>Update status</label>
              <select
                id={`status-${r.case_code}`}
                value={draft.status}
                onChange={e => updateDraft(r.case_code, 'status', e.target.value)}
                style={{ width: '100%', padding: '8px', marginTop: 4, borderRadius: 8, border: '1px solid #9db0a9' }}
              >
                {STATUS_OPTIONS.map(o => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>

            <div style={{ marginTop: 10 }}>
              <label className="muted" htmlFor={`reply-${r.case_code}`}>Reply for survivor</label>
              <textarea
                id={`reply-${r.case_code}`}
                rows={2}
                placeholder="Write a reply visible when she checks status..."
                value={draft.reply}
                onChange={e => updateDraft(r.case_code, 'reply', e.target.value)}
                style={{ marginTop: 4 }}
              />
            </div>

            <button
              className="btn-primary"
              style={{ marginTop: 10 }}
              onClick={() => handleSave(r.case_code)}
              disabled={savingCode === r.case_code}
            >
              {savingCode === r.case_code ? 'Saving…' : 'Save update'}
            </button>
            {savedCode === r.case_code && (
              <p className="muted" style={{ marginTop: 6, color: '#14543a' }}>Saved.</p>
            )}
          </div>
        );
      })}
    </div>
  );
}
