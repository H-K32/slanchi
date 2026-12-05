import { useState } from 'react';
import PeriodTracker from './screens/PeriodTracker.jsx';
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

// Storage key kept from the calculator disguise so existing saved unlock
// codes continue to work after the UI swap.
const CALC_CODE_KEY = 'calc_pref_v1';

function loadSavedCode() {
  try {
    return window.localStorage.getItem(CALC_CODE_KEY) ?? '';
  } catch {
    return '';
  }
}

export default function App() {
  const isProviderRoute =
    typeof window !== 'undefined' &&
    (window.location.pathname === '/provider' || window.location.hash === '#provider');

  const [screen, setScreen] = useState('tracker');
  const [lang, setLang] = useState('en');
  const [caseCode, setCaseCode] = useState(null);
  const [openCode, setOpenCode] = useState(loadSavedCode);
  const [sessionKey, setSessionKey] = useState(0);

  function updateOpenCode(nextCode) {
    setOpenCode(nextCode);
    try {
      window.localStorage.setItem(CALC_CODE_KEY, nextCode);
    } catch {
      // Ignore storage errors in restricted contexts
    }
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
            onBack={screen !== 'home' ? () => setScreen('home') : undefined}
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
