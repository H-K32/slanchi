export default function TopBar({ title, lang = 'en', onLangChange, onBack, onExit }) {
  return (
    <div className="topbar">
      {onBack && (
        <button className="btn-back" onClick={onBack} aria-label="Back to Safe Space">
          ‹ {lang === 'am' ? 'ተመለስ' : 'Back'}
        </button>
      )}
      <span className="topbar-title">{title}</span>
      {onLangChange && (
        <div className="lang-switch" role="group" aria-label="Language">
          <button
            type="button"
            className={`lang-btn${lang === 'am' ? ' on' : ''}`}
            onClick={() => onLangChange('am')}
          >
            AMH
          </button>
          <button
            type="button"
            className={`lang-btn${lang === 'en' ? ' on' : ''}`}
            onClick={() => onLangChange('en')}
          >
            ENG
          </button>
        </div>
      )}
      <button className="btn-exit" onClick={onExit}>
        {lang === 'am' ? 'ውጣ' : 'Exit'}
      </button>
    </div>
  );
}
