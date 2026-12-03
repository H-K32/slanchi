import { useState } from 'react';
import { submitReport } from '../../api.js';
import ErrorBanner from '../../components/ErrorBanner.jsx';

function formatErrors(data) {
  if (typeof data === 'string') return data;
  return Object.entries(data)
    .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(' ') : v}`)
    .join('\n');
}

export default function SendStep({ form, inDanger, receiver, onSuccess, onBack }) {
  const [anonymous, setAnonymous] = useState(true);
  const [contact, setContact] = useState('');
  const [consent, setConsent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);

  async function handleSend() {
    setError(null);
    setSending(true);
    try {
      const { ok, status, data } = await submitReport({
        consent: true,
        types: form.types,
        needs: form.needs,
        receiver,
        anonymous,
        contact: anonymous ? null : (contact || null),
        when: form.when || null,
        where: form.where || null,
        details: form.details || null,
        region: form.region,
        under_18: form.under_18,
        evidence_ids: [],
      });

      if (ok && status === 201) {
        onSuccess(data.case_code);
      } else {
        setError(formatErrors(data));
      }
    } catch {
      setError('Could not reach the server. Please check your connection and try again.');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="page">
      <div className="demo-banner">
        <strong>Demo:</strong> your report goes to a simulated organisation, not to the services listed.
        To get help now, call them.
      </div>

      {inDanger && (
        <div className="danger-banner">
          <strong>You said you are in danger.</strong> Please call{' '}
          <a href="tel:991">991</a> or <a href="tel:907">907</a> if you need immediate help.
        </div>
      )}

      <ErrorBanner message={error} />

      <div className="card">
        <div className="toggle-row">
          <span>Send anonymously</span>
          <button
            type="button"
            className={`switch${anonymous ? ' on' : ''}`}
            aria-pressed={anonymous}
            aria-label="Send anonymously"
            onClick={() => setAnonymous(a => !a)}
          />
        </div>
        {!anonymous && (
          <input
            type="tel"
            placeholder="Phone or contact (optional)"
            value={contact}
            onChange={e => setContact(e.target.value)}
            style={{ marginTop: 10 }}
          />
        )}
      </div>

      <div className="card">
        <label className="consent-row">
          <input
            type="checkbox"
            checked={consent}
            onChange={e => setConsent(e.target.checked)}
          />
          <span>I understand what will be shared and I consent to sending this report.</span>
        </label>
      </div>

      <div className="step-nav">
        <button className="btn-secondary" onClick={onBack} disabled={sending}>Back</button>
        <button
          className="btn-primary"
          onClick={handleSend}
          disabled={!consent || sending}
        >
          {sending ? 'Sending…' : 'Send report'}
        </button>
      </div>
    </div>
  );
}
