export default function Home({ onNavigate }) {
  return (
    <div className="page">
      <div className="home-intro card">
        <p>Only you can see this. Press <strong>Exit</strong> at any time to return to the calculator.</p>
      </div>
      <button className="home-tile tile-report" onClick={() => onNavigate('report')}>
        <span className="tile-icon">📋</span>
        <span className="tile-label">Report</span>
        <span className="tile-sub">Tell a provider what happened</span>
      </button>
      <button className="home-tile tile-status" onClick={() => onNavigate('status')}>
        <span className="tile-icon">🔍</span>
        <span className="tile-label">Check status</span>
        <span className="tile-sub">Enter your case code</span>
      </button>
      <button className="home-tile tile-directory" onClick={() => onNavigate('directory')}>
        <span className="tile-icon">📞</span>
        <span className="tile-label">Directory</span>
        <span className="tile-sub">Hotlines and services</span>
      </button>
      <button className="home-tile tile-ask" onClick={() => onNavigate('ask')}>
        <span className="tile-icon">💬</span>
        <span className="tile-label">Ask</span>
        <span className="tile-sub">Questions in Amharic or English</span>
      </button>
    </div>
  );
}
