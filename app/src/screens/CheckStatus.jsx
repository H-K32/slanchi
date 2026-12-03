import { useState } from 'react';
import { fetchStatus } from '../api.js';
import ErrorBanner from '../components/ErrorBanner.jsx';

const STATUS_LABELS = {
  received:  'Received',
  in_review: 'In review',
  replied:   'Replied',
};

export default function CheckStatus() {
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
        setError('Too many requests. Please wait a minute and try again.');
      } else if (status === 404 || (ok && data.status === null)) {
        setError('No report found for that code. Please check and try again.');
      } else if (ok) {
        setResult(data);
      } else {
        setError('Something went wrong. Please try again.');
      }
    } catch {
      setError('Could not reach the server. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page">
      <div className="card">
        <h2>Check your report status</h2>
        <input
          type="text"
          placeholder="e.g. BE-7KQ-2XP"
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
          {loading ? 'Checking…' : 'Check status'}
        </button>
      </div>

      <ErrorBanner message={error} />

      {result && (
        <div className="card">
          <div className="status-row">
            <span className="muted">Case code</span>
            <span>{result.case_code}</span>
          </div>
          <div className="status-row">
            <span className="muted">Status</span>
            <span className={`status-pill status-${result.status}`}>
              {STATUS_LABELS[result.status] ?? result.status}
            </span>
          </div>
          {result.reply && (
            <div className="status-reply">
              <span className="muted">Reply from provider:</span>
              <p>{result.reply}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
