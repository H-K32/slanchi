import { useState } from 'react';

// Demo open code — disguise only, not security. Documented in README.
const OPEN_CODE = '1234';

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
      .replace(/−/g, '-');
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

export default function Calculator({ onUnlock }) {
  const [display, setDisplay] = useState('0');
  const [expr, setExpr] = useState('');
  const [fresh, setFresh] = useState(true); // next digit replaces display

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
      // Check open code before evaluating
      if (expr === OPEN_CODE || display === OPEN_CODE) {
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
    </div>
  );
}
