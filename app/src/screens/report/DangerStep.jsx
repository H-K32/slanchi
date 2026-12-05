import { TRANSLATIONS } from '../../i18n.js';

export default function DangerStep({ lang = 'en', inDanger, onChange, onNext }) {
  const r = TRANSLATIONS[lang].report;
  const t = r.danger;
  return (
    <div className="page">
      <div className="card">
        <h2>{t.question}</h2>
        <div className="chips" style={{ marginTop: 10 }}>
          <button type="button" className={`chip${inDanger === true ? ' on' : ''}`} onClick={() => onChange(true)}>{t.yes}</button>
          <button type="button" className={`chip${inDanger === false ? ' on' : ''}`} onClick={() => onChange(false)}>{t.no}</button>
        </div>
      </div>

      {inDanger && (
        <div className="danger-banner">
          <p><strong>{t.callNow}</strong></p>
          <div className="call-row">
            <a href="tel:991" className="btn-call">{t.call991}</a>
            <a href="tel:907" className="btn-call">{t.call907}</a>
          </div>
          <p className="call-note">{t.note}</p>
        </div>
      )}

      <button
        className="btn-primary"
        onClick={onNext}
        disabled={inDanger === null}
      >
        {r.continue}
      </button>
    </div>
  );
}
