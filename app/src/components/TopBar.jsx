export default function TopBar({ title, lang = 'en', onLangChange, onExit }) {
  return (
    <div className="topbar">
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
