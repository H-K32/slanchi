import { useState } from 'react';
import { TRANSLATIONS } from '../i18n.js';

export default function CaseCode({ code, lang = 'en', onDone }) {
  const [hidden, setHidden] = useState(false);
  const t = TRANSLATIONS[lang].caseCode;

  return (
    <div className="page">
      <div className="card">
        <h2>{t.heading}</h2>
        <p style={{ fontSize: 14, marginBottom: 8 }}>
          {lang === 'am' ? 'የጉዳይ ኮድዎ፡' : 'Your case code:'}
        </p>
        <div className="case-code-box" aria-live="polite">
          {hidden ? '••• ••• •••' : code}
        </div>
        <button
          type="button"
          className="btn-secondary"
          style={{ marginTop: 10 }}
          onClick={() => setHidden(h => !h)}
        >
          {hidden
            ? (lang === 'am' ? 'ኮድ አሳይ' : 'Show code')
            : (lang === 'am' ? 'ኮድ ደብቅ' : 'Hide code')}
        </button>
        <p className="case-note" style={{ marginTop: 10 }}>
          {t.note}
        </p>
      </div>
      <button className="btn-primary" onClick={onDone}>{t.done}</button>
    </div>
  );
}
