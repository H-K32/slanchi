
import { useState, useEffect, useRef } from 'react';
import { fetchProviderMe, fetchProviderReports, updateProviderReport } from '../api.js';
import ErrorBanner from '../components/ErrorBanner.jsx';

const STATUS_OPTIONS = [
  { value: 'received', label: 'Received' },
  { value: 'in_review', label: 'In review' },
  { value: 'replied', label: 'Replied' },
];

const REFRESH_MS = 10_000;

export default function ProviderDashboard() {
  const [providerKey, setProviderKey] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [receiverLabel, setReceiverLabel] = useState('');
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [savingCode, setSavingCode] = useState(null);
  const [savedCode, setSavedCode] = useState(null);
  const focusedCode = useRef(null);

  // Auto-refresh every 10 seconds while unlocked
  useEffect(() => {
    if (!unlocked) return;

    const id = setInterval(() => silentRefresh(), REFRESH_MS);

    return () => clearInterval(id);
  }, [unlocked, providerKey]); // eslint-disable-line react-hooks/exhaustive-deps

  async function silentRefresh() {
    try {
      const { ok, data } = await fetchProviderReports(providerKey.trim());

      if (!ok) return;

      setReports(data);

      // Merge server data into drafts, but never overwrite
      // a field the user is currently editing.
      setDrafts(prev => {
        const next = { ...prev };

        for (const r of data) {
          const editing = focusedCode.current === r.case_code;

          if (!editing) {
            next[r.case_code] = {
              status: r.status,
              reply: r.reply ?? '',
            };
          }
        }

        return next;
      });
    } catch {
      // Silent background refresh.
    }
  }

  async function loadReports(keyToUse = providerKey) {
    setError(null);
    setLoading(true);

    try {
      const key = keyToUse.trim();

      const meRes = await fetchProviderMe(key);

      if (meRes.status === 403) {
        setError('Invalid access key. Please check and try again.');
        setUnlocked(false);
        return;
      }

      if (!meRes.ok) {
        setError('Could not reach the server. Please check your connection.');
        return;
      }

      setReceiverLabel(meRes.data.label);

      const { ok, data } = await fetchProviderReports(key);

      if (!ok) {
        setError('Could not load reports. Please try again.');
        return;
      }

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
        {
          status: draft.status,
          reply: draft.reply || null,
        },
      );

      if (status === 403) {
        setError('Session expired. Please sign in again.');
        setUnlocked(false);
      } else if (ok) {
        setReports(prev =>
          prev.map(r => (r.case_code === caseCode ? data : r))
        );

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

  function logout() {
    setUnlocked(false);
    setReports([]);
    setProviderKey('');
    setReceiverLabel('');
    setDrafts({});
    setError(null);
  }

  const newCount = reports.filter(
    r => r.status === 'received'
  ).length;

  return (
    <div className="page">

      {/* Provider demo banner */}
      <div className="demo-banner">
        <strong>Provider Dashboard (Demo)</strong> — Separate from the survivor app.
      </div>

      {!unlocked ? (
        <div className="card">
          <h2>Provider portal</h2>

          <input
            type="password"
            placeholder="Access key"
            value={providerKey}
            onChange={e => setProviderKey(e.target.value)}
            onKeyDown={e =>
              e.key === 'Enter' &&
              providerKey.trim() &&
              loadReports()
            }
            aria-label="Access key"
          />

          <button
            className="btn-primary"
            style={{ marginTop: 10 }}
            onClick={() => loadReports()}
            disabled={!providerKey.trim() || loading}
          >
            {loading ? 'Loading…' : 'Sign in'}
          </button>
        </div>
      ) : (
        <div
          className="card"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span style={{ fontSize: 14 }}>
            <strong>{receiverLabel}</strong>
            {' · '}
            <strong>{reports.length}</strong> report
            {reports.length === 1 ? '' : 's'}

            {newCount > 0 && (
              <span className="badge-new" style={{ marginLeft: 8 }}>
                {newCount} New
              </span>
            )}
          </span>

          <div
            style={{
              display: 'flex',
              gap: 8,
              alignItems: 'center',
            }}
          >
            <button
              className="btn-secondary"
              onClick={() => loadReports()}
              disabled={loading}
            >
              {loading ? 'Refreshing…' : 'Refresh'}
            </button>

            <button
              className="btn-secondary"
              onClick={logout}
            >
              Log out
            </button>
          </div>
        </div>
      )}

      <ErrorBanner message={error} />

      {unlocked && reports.length === 0 && (
        <div className="card">
          <p className="muted">No reports yet.</p>
        </div>
      )}

      {unlocked && reports.map(r => {
        const draft = drafts[r.case_code] ?? {
          status: r.status,
          reply: r.reply ?? '',
        };

        const isNew = r.status === 'received';

        return (
          <div key={r.case_code} className="card">

            <div className="status-row">
              <span
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <strong>{r.case_code}</strong>

                {isNew && (
                  <span className="badge-new">New</span>
                )}
              </span>

              <span className={`status-pill status-${r.status}`}>
                {STATUS_OPTIONS.find(
                  o => o.value === r.status
                )?.label ?? r.status}
              </span>
            </div>

            <p className="muted" style={{ marginTop: 6 }}>
              Types: {r.types.join(', ')} · Needs: {r.needs.join(', ')}
            </p>

            <p className="muted">
              Region: {r.region}
              {r.under_18 ? ' · Under 18' : ''}
              {r.has_evidence ? ' · Has evidence' : ''}
            </p>

            {r.when && (
              <p className="muted">When: {r.when}</p>
            )}

            {r.where && (
              <p className="muted">Where: {r.where}</p>
            )}

            {r.details && (
              <p style={{ marginTop: 6 }}>{r.details}</p>
            )}

            <p className="muted" style={{ marginTop: 6 }}>
              Contact: {r.contact ?? 'Anonymous'}
            </p>

            <div style={{ marginTop: 10 }}>
              <label
                className="muted"
                htmlFor={`status-${r.case_code}`}
              >
                Update status
              </label>

              <select
                id={`status-${r.case_code}`}
                value={draft.status}
                onChange={e =>
                  updateDraft(r.case_code, 'status', e.target.value)
                }
                style={{
                  width: '100%',
                  padding: '8px',
                  marginTop: 4,
                  borderRadius: 8,
                  border: '1px solid #9db0a9',
                }}
              >
                {STATUS_OPTIONS.map(o => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ marginTop: 10 }}>
              <label
                className="muted"
                htmlFor={`reply-${r.case_code}`}
              >
                Reply for survivor
              </label>

              <textarea
                id={`reply-${r.case_code}`}
                rows={2}
                placeholder="Write a reply visible when she checks status…"
                value={draft.reply}
                onChange={e =>
                  updateDraft(r.case_code, 'reply', e.target.value)
                }
                onFocus={() => {
                  focusedCode.current = r.case_code;
                }}
                onBlur={() => {
                  focusedCode.current = null;
                }}
                style={{ marginTop: 4 }}
              />
            </div>

            <button
              className="btn-primary"
              style={{ marginTop: 10 }}
              onClick={() => handleSave(r.case_code)}
              disabled={savingCode === r.case_code}
            >
              {savingCode === r.case_code
                ? 'Saving…'
                : 'Save update'}
            </button>

            {savedCode === r.case_code && (
              <p
                className="muted"
                style={{ marginTop: 6, color: '#14543a' }}
              >
                Saved.
              </p>
            )}
          </div>
        );
      })}

      {unlocked && (
        <p
          style={{
            textAlign: 'center',
            fontSize: 11,
            color: 'var(--mut)',
          }}
        >
          Synthetic data
        </p>
      )}

    </div>
  );
}
