import { useState } from 'react';
import { fetchStatus } from '../api.js';
import ErrorBanner from '../components/ErrorBanner.jsx';
import { TRANSLATIONS } from '../i18n.js';

export default function CheckStatus({ lang = 'en' }) {
  const t = TRANSLATIONS[lang].statusScreen;
  const [input, setInput] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  async function handleCheck() {
    setError(null);
    setResult(null);
    setLoading(true);
    try {
      const { ok, status, data } = await fetchStatus(input.trim());
      if (status === 429) {
        setError(t.errors.rateLimit);
      } else if (status === 404 || (ok && data.status === null)) {
        setError(t.errors.notFound);
      } else if (ok) {
        setResult(data);
      } else {
        setError(t.errors.generic);
      }
    } catch {
      setError(t.errors.network);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page">
      <div className="card">
        <h2>{t.heading}</h2>
        <input
          type="text"
          placeholder={t.placeholder}
          value={input}
          onChange={e => setInput(e.target.value)}
          style={{ marginTop: 8 }}
          aria-label="Case code"
        />
        <button
          className="btn-primary"
          style={{ marginTop: 10, width: '100%' }}
          onClick={handleCheck}
          disabled={!input.trim() || loading}
        >
          {loading ? t.checking : t.button}
        </button>
      </div>

      <ErrorBanner message={error} />

      {result && (
        <div className="card">
          <div className="status-row">
            <span className="muted">{t.caseCode}</span>
            <span>{result.case_code}</span>
          </div>
          <div className="status-row">
            <span className="muted">{t.statusLabel}</span>
            <span className={`status-pill status-${result.status}`}>
              {t.statuses[result.status] ?? result.status}
            </span>
          </div>
          {result.reply && (
            <div className="status-reply">
              <span className="muted">{t.replyFrom}</span>
              <p>{result.reply}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
