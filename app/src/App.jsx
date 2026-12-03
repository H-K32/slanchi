import { useState } from 'react';
import Home from './screens/Home.jsx';
import ReportFlow from './screens/ReportFlow.jsx';
import CaseCode from './screens/CaseCode.jsx';
import CheckStatus from './screens/CheckStatus.jsx';
import Directory from './screens/Directory.jsx';
import TopBar from './components/TopBar.jsx';
import './styles.css';

const TITLES = {
  home:      'Safe Space',
  report:    'Report',
  casecode:  'Report sent',
  status:    'Check status',
  directory: 'Directory',
};

export default function App() {
  const [screen, setScreen] = useState('home');
  const [caseCode, setCaseCode] = useState(null);
  const [sessionKey, setSessionKey] = useState(0);

  function exit() {
    setCaseCode(null);
    setSessionKey(k => k + 1);
    setScreen('home');
  }

  function handleReportSuccess(code) {
    setCaseCode(code);
    setScreen('casecode');
  }

  return (
    <div key={sessionKey}>
      <TopBar title={TITLES[screen] ?? 'Safe Space'} onExit={exit} />
      {screen === 'home'      && <Home onNavigate={setScreen} />}
      {screen === 'report'    && <ReportFlow onSuccess={handleReportSuccess} />}
      {screen === 'casecode'  && <CaseCode code={caseCode} onDone={() => setScreen('home')} />}
      {screen === 'status'    && <CheckStatus />}
      {screen === 'directory' && <Directory />}
    </div>
  );
}
