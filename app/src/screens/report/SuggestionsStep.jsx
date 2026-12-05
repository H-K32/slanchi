import { useEffect, useState } from 'react';
import { fetchSuggestions } from '../../api.js';
import Chip from '../../components/Chip.jsx';
import ErrorBanner from '../../components/ErrorBanner.jsx';
import { TRANSLATIONS } from '../../i18n.js';

const RECEIVER_KEYS = ['crisis_center', 'legal_aid', 'helpline', 'health_clinic'];

export default function SuggestionsStep({ lang = 'en', form, inDanger, receiver, onReceiverChange, onNext, onBack }) {
  const r = TRANSLATIONS[lang].report;
  const t = r.suggestions;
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
        setError(t.loadErr);
      }
    }).catch(() => {
      if (!cancelled) setError(t.netErr);
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });

    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="page">
      {loading && <div className="card muted">{t.loading}</div>}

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
          <h2>{t.contactsHeading}</h2>
          {suggestions.contacts.map(c => (
            <div key={c.id} className="contact-row">
              <div className="contact-name">{c.name}</div>
              {c.reason && <div className="contact-reason muted">{c.reason}</div>}
              {c.phone
                ? <a href={`tel:${c.phone}`} className="contact-phone">{c.phone}</a>
                : <span className="muted">{t.noNumber}</span>
              }
              {!c.verified_by_call && (
                <span className="unverified">{t.unverified}</span>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="card">
        <h2>{t.receiverHeading}</h2>
        <div className="chips">
          {RECEIVER_KEYS.map(key => (
            <Chip
              key={key}
              label={t.receivers[key]}
              on={receiver === key}
              onClick={() => onReceiverChange(key)}
            />
          ))}
        </div>
      </div>

      <div className="step-nav">
        <button className="btn-secondary" onClick={onBack}>{r.back}</button>
        <button className="btn-primary" onClick={onNext} disabled={!receiver}>{r.continue}</button>
      </div>
    </div>
  );
}
