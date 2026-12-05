import { useEffect, useState } from 'react';
import PeriodTracker from './screens/PeriodTracker.jsx';
import { hashCode, migrateIfPlainText, STORAGE_KEY } from './unlockCode.js';
import Home from './screens/Home.jsx';
import ReportFlow from './screens/ReportFlow.jsx';
import CaseCode from './screens/CaseCode.jsx';
import CheckStatus from './screens/CheckStatus.jsx';
import Directory from './screens/Directory.jsx';
import Ask from './screens/Ask.jsx';
import ProviderDashboard from './screens/ProviderDashboard.jsx';
import TopBar from './components/TopBar.jsx';
import { TRANSLATIONS } from './i18n.js';
import './styles.css';

export default function App() {
  const isProviderRoute =
    typeof window !== 'undefined' &&
    (window.location.pathname === '/provider' || window.location.hash === '#provider');

  const [screen, setScreen] = useState('tracker');
  const [lang, setLang] = useState('en');
  const [caseCode, setCaseCode] = useState(null);
  const [openCode, setOpenCode] = useState('');
  const [sessionKey, setSessionKey] = useState(0);

  // On first mount: migrate any plain-text code to PBKDF2 hash, then load.
  useEffect(() => {
    migrateIfPlainText().then(stored => setOpenCode(stored));
  }, []);

  async function updateOpenCode(nextCode) {
    const hashed = await hashCode(nextCode);
    // hashed is null only when Web Crypto is unavailable (non-HTTPS, non-localhost).
    // In that case we store nothing — the app stays as a normal tracker.
    if (!hashed) return;
    setOpenCode(hashed);
    try { window.localStorage.setItem(STORAGE_KEY, hashed); } catch {}
  }

  if (isProviderRoute) {
    return (
      <div>
        <div className="topbar">
          <span className="topbar-title">Provider portal</span>
        </div>
        <ProviderDashboard />
      </div>
    );
  }

  function exit() {
    setCaseCode(null);
    setSessionKey(k => k + 1);
    setScreen('tracker');
  }

  function handleReportSuccess(code) {
    setCaseCode(code);
    setScreen('casecode');
  }

  return (
    <div key={sessionKey}>
      {screen === 'tracker' ? (
        <PeriodTracker
          openCode={openCode}
          onOpenCodeChange={updateOpenCode}
          onUnlock={() => setScreen('home')}
        />
      ) : (
        <>
          <TopBar
            title={TRANSLATIONS[lang].titles[screen] ?? TRANSLATIONS[lang].titles.home}
            lang={lang}
            onLangChange={setLang}
            onExit={exit}
          />
          {screen === 'home'      && <Home lang={lang} onNavigate={setScreen} />}
          {screen === 'report'    && <ReportFlow lang={lang} onSuccess={handleReportSuccess} />}
          {screen === 'casecode'  && <CaseCode lang={lang} code={caseCode} onDone={() => setScreen('home')} />}
          {screen === 'status'    && <CheckStatus lang={lang} />}
          {screen === 'directory' && <Directory lang={lang} />}
          {screen === 'ask'       && <Ask lang={lang} />}
        </>
      )}
    </div>
  );
}
