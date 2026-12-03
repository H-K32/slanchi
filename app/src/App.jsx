import { useState } from 'react';
import ReportForm from './ReportForm';
import CaseCode from './CaseCode';
import './styles.css';

export default function App() {
  const [caseCode, setCaseCode] = useState(null);
  const [formKey, setFormKey] = useState(0);

  function handleSuccess(code) {
    setCaseCode(code);
  }

  function handleExit() {
    setCaseCode(null);
    setFormKey(k => k + 1); // resets form state
  }

  return (
    <>
      <div className="topbar">
        <h1>Safe Space · Report</h1>
        <button className="btn-exit" onClick={handleExit}>Exit</button>
      </div>
      <div className="page">
        {caseCode
          ? <CaseCode code={caseCode} onNewReport={handleExit} />
          : <ReportForm key={formKey} onSuccess={handleSuccess} />
        }
      </div>
    </>
  );
}
