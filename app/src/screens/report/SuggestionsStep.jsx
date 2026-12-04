import { useEffect, useState } from 'react';
import { fetchSuggestions } from '../../api.js';
import Chip from '../../components/Chip.jsx';
import ErrorBanner from '../../components/ErrorBanner.jsx';

const RECEIVERS = [
  { value: 'crisis_center',  label: 'Crisis center' },
  { value: 'legal_aid',      label: 'Legal aid' },
  { value: 'helpline',       label: 'Helpline' },
  { value: 'health_clinic',  label: 'Health clinic' },
];

export default function SuggestionsStep({ form, inDanger, receiver, onReceiverChange, onNext, onBack }) {
  const [suggestions, setSuggestions] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    fetchSuggestions({
      types: form.types,
      needs: form.needs,
      region: form.region,
      under_18: form.under_18,
      in_danger: inDanger === true,
      within_72h: form.within_72h,
    }).then(({ ok, data }) => {
      if (cancelled) return;
      if (ok) {
        setSuggestions(data);
        // Preselect suggested receiver only if none chosen yet
        if (!receiver && data.suggested_receiver) {
          onReceiverChange(data.suggested_receiver);
        }
      } else {
        setError('Could not load suggestions. You can still choose a receiver below.');
      }
    }).catch(() => {
      if (!cancelled) setError('Could not reach the server. You can still choose a receiver below.');
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });

    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="page">
      {loading && <div className="card muted">Loading suggestions…</div>}

      <ErrorBanner message={error} />

      {suggestions?.messages?.length > 0 && (
        <div className="card suggestion-messages">
          {suggestions.messages.map((m, i) => (
            <p key={i} className="suggestion-msg">{m}</p>
          ))}
        </div>
      )}

      {suggestions?.contacts?.length > 0 && (
        <div className="card">
          <h2>Suggested contacts</h2>
          {suggestions.contacts.map(c => (
            <div key={c.id} className="contact-row">
              <div className="contact-name">{c.name}</div>
              {c.reason && <div className="contact-reason muted">{c.reason}</div>}
              {c.phone
                ? <a href={`tel:${c.phone}`} className="contact-phone">{c.phone}</a>
                : <span className="muted">No checked number</span>
              }
              {!c.verified_by_call && (
                <span className="unverified">Not yet confirmed by phone</span>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="card">
        <h2>Who should receive your report?</h2>
        <div className="chips">
          {RECEIVERS.map(r => (
            <Chip
              key={r.value}
              label={r.label}
              on={receiver === r.value}
              onClick={() => onReceiverChange(r.value)}
            />
          ))}
        </div>
      </div>

      <div className="step-nav">
        <button className="btn-secondary" onClick={onBack}>Back</button>
        <button className="btn-primary" onClick={onNext} disabled={!receiver}>Continue</button>
      </div>
    </div>
  );
}
