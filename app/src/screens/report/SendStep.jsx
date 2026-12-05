import { useState } from 'react';
import { submitReport } from '../../api.js';
import ErrorBanner from '../../components/ErrorBanner.jsx';
import { TRANSLATIONS } from '../../i18n.js';

function formatErrors(data) {
  if (typeof data === 'string') return data;
  return Object.entries(data)
    .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(' ') : v}`)
    .join('\n');
}

export default function SendStep({ lang = 'en', form, inDanger, receiver, onSuccess, onBack }) {
  const r = TRANSLATIONS[lang].report;
  const t = r.send;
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
      setError(t.netErr);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="page">
      <div className="demo-banner">
        <strong>{t.demoStrong}</strong> {t.demoText}
      </div>

      {inDanger && (
        <div className="danger-banner">
          <strong>{t.dangerStrong}</strong> {t.dangerCall}{' '}
          <a href="tel:991">991</a> {t.dangerOr} <a href="tel:907">907</a> {t.dangerEnd}
        </div>
      )}

      <ErrorBanner message={error} />

      <div className="card">
        <div className="toggle-row">
          <span>{t.anonymous}</span>
          <button
            type="button"
            className={`switch${anonymous ? ' on' : ''}`}
            aria-pressed={anonymous}
            aria-label={t.anonymous}
            onClick={() => setAnonymous(a => !a)}
          />
        </div>
        {!anonymous && (
          <input
            type="tel"
            placeholder={t.contactPlaceholder}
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
          <span>{t.consent}</span>
        </label>
      </div>

      <div className="step-nav">
        <button className="btn-secondary" onClick={onBack} disabled={sending}>{r.back}</button>
        <button
          className="btn-primary"
          onClick={handleSend}
          disabled={!consent || sending}
        >
          {sending ? t.sending : t.sendBtn}
        </button>
      </div>
    </div>
  );
}
