import { useState } from 'react';

const KEYS = [
  ['C', '⌫', '%', '÷'],
  ['7', '8', '9', '×'],
  ['4', '5', '6', '−'],
  ['1', '2', '3', '+'],
  ['0', '.', '', '='],
];

function calcResult(expr) {
  try {
    // Replace display operators with JS operators
    const safe = expr
      .replace(/÷/g, '/')
      .replace(/×/g, '*')
      .replace(/−/g, '-')
      .replace(/(^|[+\-*/.%() ])0+(?=\d)/g, '$1');
    // Only allow digits and basic operators
    if (!/^[\d+\-*/.%() ]+$/.test(safe)) return 'Error';
    // eslint-disable-next-line no-new-func
    const result = Function('"use strict"; return (' + safe + ')')();
    if (!isFinite(result)) return 'Error';
    return String(parseFloat(result.toFixed(10)));
  } catch {
    return 'Error';
  }
}

export default function Calculator({ openCode, onOpenCodeChange, onUnlock }) {
  const [display, setDisplay] = useState('0');
  const [expr, setExpr] = useState('');
  const [fresh, setFresh] = useState(true); // next digit replaces display
  const [showCodeSetup, setShowCodeSetup] = useState(false);
  const [newCode, setNewCode] = useState('');
  const [confirmCode, setConfirmCode] = useState('');
  const [setupError, setSetupError] = useState('');

  function saveUnlockCode(event) {
    event.preventDefault();
    setSetupError('');
    if (!/^\d{4,8}$/.test(newCode)) {
      setSetupError('Choose a code with 4 to 8 digits.');
      return;
    }
    if (newCode !== confirmCode) {
      setSetupError('The codes do not match. Please try again.');
      return;
    }
    onOpenCodeChange(newCode);
    setNewCode('');
    setConfirmCode('');
    setShowCodeSetup(false);
  }

  function press(key) {
    if (key === 'C') {
      setDisplay('0');
      setExpr('');
      setFresh(true);
      return;
    }
    if (key === '⌫') {
      if (fresh) { setDisplay('0'); return; }
      const next = display.length > 1 ? display.slice(0, -1) : '0';
      setDisplay(next);
      setExpr(e => e.slice(0, -1));
      return;
    }
    if (key === '=') {
      if (openCode && (expr === openCode || display === openCode)) {
        onUnlock();
        return;
      }
      const result = calcResult(expr || display);
      setDisplay(result);
      setExpr('');
      setFresh(true);
      return;
    }
    const isOp = ['÷', '×', '−', '+', '%'].includes(key);
    if (isOp) {
      setExpr(e => (e || display) + key);
      setDisplay(key);
      setFresh(true);
      return;
    }
    // Digit or dot
    if (fresh) {
      setDisplay(key);
      setExpr(e => e + key);
      setFresh(false);
    } else {
      const next = display === '0' && key !== '.' ? key : display + key;
      setDisplay(next);
      setExpr(e => e + key);
    }
  }

  return (
    <div className="calc-screen">
      <header className="calc-toolbar">
        <span>Calculator</span>
        <button
          className="calc-code-link"
          type="button"
          onClick={() => {
            setSetupError('');
            setShowCodeSetup(true);
          }}
        >
          {openCode ? 'Change unlock code' : 'Set unlock code'}
        </button>
      </header>
      <div className="calc-display" aria-live="polite">{display}</div>
      <div className="calc-keys">
        {KEYS.map((row, r) =>
          row.map((key, c) => {
            if (!key) return <span key={`${r}-${c}`} />;
            const isOp = ['÷', '×', '−', '+', '='].includes(key);
            const isFn = ['C', '⌫', '%'].includes(key);
            const isZero = key === '0';
            return (
              <button
                key={key}
                className={`calc-key${isOp ? ' op' : ''}${isFn ? ' fn' : ''}${isZero ? ' zero' : ''}`}
                onClick={() => press(key)}
                aria-label={key}
              >
                {key}
              </button>
            );
          })
        )}
      </div>
      <p className="calc-note">
        {openCode ? 'Enter your code and press = to open Safe Space.' : 'Set a private code to open Safe Space.'}
      </p>
      {showCodeSetup && (
        <div className="calc-setup-backdrop">
          <form className="calc-setup-card" onSubmit={saveUnlockCode}>
            <h1>{openCode ? 'Change your unlock code' : 'Set your unlock code'}</h1>
            <p>Choose 4–8 digits and enter them on the calculator to open Safe Space.</p>
            <label>
              New code
              <input
                autoComplete="new-password"
                inputMode="numeric"
                maxLength={8}
                pattern="[0-9]{4,8}"
                required
                type="password"
                value={newCode}
                onChange={event => setNewCode(event.target.value.replace(/\D/g, ''))}
              />
            </label>
            <label>
              Confirm code
              <input
                autoComplete="new-password"
                inputMode="numeric"
                maxLength={8}
                pattern="[0-9]{4,8}"
                required
                type="password"
                value={confirmCode}
                onChange={event => setConfirmCode(event.target.value.replace(/\D/g, ''))}
              />
            </label>
            {setupError && <p className="calc-setup-error" role="alert">{setupError}</p>}
            <div className="calc-setup-actions">
              <button className="calc-cancel" type="button" onClick={() => setShowCodeSetup(false)}>Cancel</button>
              <button className="calc-save" type="submit">Save code</button>
            </div>
            <p className="calc-demo-note">Demo only: the code stays in memory and resets when this page reloads.</p>
          </form>
        </div>
      )}
    </div>
  );
}
