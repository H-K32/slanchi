import { TRANSLATIONS } from '../i18n.js';

export default function Home({ lang = 'en', onNavigate }) {
  const t = TRANSLATIONS[lang];
  return (
    <div className="page">
      <a
        className="home-emergency"
        href="tel:991"
        aria-label={t.emergency.call991}
      >
        {t.emergency.call991}
      </a>
      <p className="home-emergency-note">{t.emergency.callNote}</p>
      <div className="home-intro card">
        <p>{t.homeIntro}</p>
      </div>
      <button className="home-tile tile-report" onClick={() => onNavigate('report')}>
        <span className="tile-icon">📋</span>
        <span className="tile-label">{t.tiles.report}</span>
        <span className="tile-sub">{t.tiles.reportSub}</span>
      </button>
      <button className="home-tile tile-status" onClick={() => onNavigate('status')}>
        <span className="tile-icon">🔍</span>
        <span className="tile-label">{t.tiles.status}</span>
        <span className="tile-sub">{t.tiles.statusSub}</span>
      </button>
      <button className="home-tile tile-directory" onClick={() => onNavigate('directory')}>
        <span className="tile-icon">📞</span>
        <span className="tile-label">{t.tiles.directory}</span>
        <span className="tile-sub">{t.tiles.directorySub}</span>
      </button>
      <button className="home-tile tile-ask" onClick={() => onNavigate('ask')}>
        <span className="tile-icon">💬</span>
        <span className="tile-label">{t.tiles.ask}</span>
        <span className="tile-sub">{t.tiles.askSub}</span>
      </button>
    </div>
  );
}
