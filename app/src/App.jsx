import { useState } from 'react';
import Calculator from './screens/Calculator.jsx';
import Home from './screens/Home.jsx';
import ReportFlow from './screens/ReportFlow.jsx';
import CaseCode from './screens/CaseCode.jsx';
import CheckStatus from './screens/CheckStatus.jsx';
import Directory from './screens/Directory.jsx';
import Ask from './screens/Ask.jsx';
import ProviderDashboard from './screens/ProviderDashboard.jsx';
import TopBar from './components/TopBar.jsx';
import './styles.css';

const TITLES = {
  calculator: 'Calculator',
  home:      'Safe Space',
  report:    'Report',
  casecode:  'Report sent',
  status:    'Check status',
  directory: 'Directory',
  ask:       'Ask',
};

export default function App() {
  const isProviderRoute =
    typeof window !== 'undefined' &&
    (window.location.pathname === '/provider' || window.location.hash === '#provider');

  const [screen, setScreen] = useState('calculator');
  const [caseCode, setCaseCode] = useState(null);
  const [openCode, setOpenCode] = useState('');
  const [sessionKey, setSessionKey] = useState(0);

  if (isProviderRoute) {
    return (
      <div>
        <div className="topbar">
          <span className="topbar-title">Provider Dashboard</span>
        </div>
        <ProviderDashboard />
      </div>
    );
  }

  function exit() {
    setCaseCode(null);
    setSessionKey(k => k + 1);
    setScreen('calculator');
  }

  function handleReportSuccess(code) {
    setCaseCode(code);
    setScreen('casecode');
  }

  return (
    <div key={sessionKey}>
      {screen === 'calculator' ? (
        <Calculator
          openCode={openCode}
          onOpenCodeChange={setOpenCode}
          onUnlock={() => setScreen('home')}
        />
      ) : (
        <>
          <TopBar title={TITLES[screen] ?? 'Safe Space'} onExit={exit} />
          {screen === 'home'      && <Home onNavigate={setScreen} />}
          {screen === 'report'    && <ReportFlow onSuccess={handleReportSuccess} />}
          {screen === 'casecode'  && <CaseCode code={caseCode} onDone={() => setScreen('home')} />}
          {screen === 'status'    && <CheckStatus />}
          {screen === 'directory' && <Directory />}
          {screen === 'ask'       && <Ask />}
        </>
      )}
    </div>
  );
}
