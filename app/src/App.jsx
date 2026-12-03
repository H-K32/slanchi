import { useState } from "react";

const CASE_CODE_PATTERN = /^BE-[A-HJ-NP-Z2-9]{3}-[A-HJ-NP-Z2-9]{3}$/;
const KEYS = [
  ["C", "clear"],
  ["⌫", "backspace"],
  ["%", "percent"],
  ["÷", "operator"],
  ["7", "digit"],
  ["8", "digit"],
  ["9", "digit"],
  ["×", "operator"],
  ["4", "digit"],
  ["5", "digit"],
  ["6", "digit"],
  ["−", "operator"],
  ["1", "digit"],
  ["2", "digit"],
  ["3", "digit"],
  ["+", "operator"],
  ["0", "digit"],
  [".", "decimal"],
  ["=", "equals"],
];

function calculate(left, operator, right) {
  const a = Number(left);
  const b = Number(right);
  const result = {
    "+": () => a + b,
    "−": () => a - b,
    "×": () => a * b,
    "÷": () => b === 0 ? NaN : a / b,
  }[operator]?.();

  if (!Number.isFinite(result)) return "Error";
  return String(Number(result.toPrecision(10)));
}

function App() {
  const [screen, setScreen] = useState("calculator");
  const [display, setDisplay] = useState("0");
  const [entrySequence, setEntrySequence] = useState("");
  const [previousValue, setPreviousValue] = useState(null);
  const [operator, setOperator] = useState(null);
  const [waitingForOperand, setWaitingForOperand] = useState(false);
  const [unlockCode, setUnlockCode] = useState("");
  const [showCodeSetup, setShowCodeSetup] = useState(false);
  const [newCode, setNewCode] = useState("");
  const [confirmCode, setConfirmCode] = useState("");
  const [setupError, setSetupError] = useState("");
  const [caseCode, setCaseCode] = useState("");
  const [statusResult, setStatusResult] = useState(null);
  const [statusError, setStatusError] = useState("");
  const [loading, setLoading] = useState(false);

  function clearCalculator() {
    setDisplay("0");
    setEntrySequence("");
    setPreviousValue(null);
    setOperator(null);
    setWaitingForOperand(false);
  }

  function enterDigit(digit) {
    setDisplay((current) => {
      if (waitingForOperand || current === "Error") {
        return digit;
      }
      if (current === "0" && entrySequence === "" && digit !== "0") return digit;
      if (current === "0" && entrySequence === "") return "0";
      return current.length < 12 ? current + digit : current;
    });
    setEntrySequence((current) => waitingForOperand ? digit : current + digit);
    setWaitingForOperand(false);
  }

  function enterDecimal() {
    setDisplay((current) => {
      if (waitingForOperand || current === "Error") return "0.";
      return current.includes(".") ? current : `${current}.`;
    });
    setEntrySequence((current) => waitingForOperand ? "." : `${current}.`);
    setWaitingForOperand(false);
  }

  function chooseOperator(nextOperator) {
    if (display === "Error") {
      clearCalculator();
      return;
    }

    if (waitingForOperand) {
      setOperator(nextOperator);
      return;
    }

    if (operator && previousValue !== null) {
      const result = calculate(previousValue, operator, display);
      setDisplay(result);
      setPreviousValue(result === "Error" ? null : result);
    } else {
      setPreviousValue(display);
    }
    setOperator(nextOperator);
    setEntrySequence("");
    setWaitingForOperand(true);
  }

  function enterEquals() {
    if (!operator && unlockCode && entrySequence === unlockCode) {
      clearCalculator();
      setScreen("home");
      return;
    }

    if (operator && previousValue !== null) {
      setDisplay(calculate(previousValue, operator, display));
      setPreviousValue(null);
      setOperator(null);
      setEntrySequence("");
      setWaitingForOperand(true);
    }
  }

  function pressKey(label, action) {
    if (action === "digit") enterDigit(label);
    if (action === "decimal") enterDecimal();
    if (action === "clear") clearCalculator();
    if (action === "backspace") {
      setDisplay((current) => current.length > 1 ? current.slice(0, -1) : "0");
      setEntrySequence((current) => current.slice(0, -1));
      setWaitingForOperand(false);
    }
    if (action === "percent") {
      const value = Number(display) / 100;
      setDisplay(Number.isFinite(value) ? String(value) : "Error");
      setEntrySequence("");
      setWaitingForOperand(false);
    }
    if (action === "operator") chooseOperator(label);
    if (action === "equals") enterEquals();
  }

  function saveUnlockCode(event) {
    event.preventDefault();
    setSetupError("");
    if (!/^\d{4,8}$/.test(newCode)) {
      setSetupError("Choose a code with 4 to 8 digits.");
      return;
    }
    if (newCode !== confirmCode) {
      setSetupError("The codes do not match. Please try again.");
      return;
    }
    setUnlockCode(newCode);
    setNewCode("");
    setConfirmCode("");
    setShowCodeSetup(false);
  }

  function exitToCalculator() {
    setScreen("calculator");
    setCaseCode("");
    setStatusResult(null);
    setStatusError("");
    clearCalculator();
  }

  async function checkStatus(event) {
    event.preventDefault();
    setStatusError("");
    setStatusResult(null);

    const normalizedCode = caseCode.trim().toUpperCase();
    if (!CASE_CODE_PATTERN.test(normalizedCode)) {
      setStatusError("Enter the case code in the format BE-7KQ-2XP.");
      return;
    }

    setLoading(true);
    let response;
    try {
      response = await fetch(
        `/api/reports/${encodeURIComponent(normalizedCode)}/status/`,
      );
    } catch {
      setLoading(false);
      setStatusError("We couldn't connect. Your code is still here; try again when you can.");
      return;
    }

    try {
      if (response.status === 404) {
        setStatusError("We couldn't find a report with that code. Check it and try again.");
        return;
      }
      if (!response.ok) {
        setStatusError("We couldn't check the status just now. Your code is still here; try again.");
        return;
      }

      const result = await response.json();
      if (
        !["received", "reviewed", "replied"].includes(result.status)
        || typeof result.updated_at !== "string"
        || !Number.isFinite(Date.parse(result.updated_at))
        || (result.message !== null && typeof result.message !== "string")
      ) {
        setStatusError("The status response was incomplete. Please try again later.");
        return;
      }
      setStatusResult(result);
    } catch {
      setStatusError("The status response could not be read. Please try again later.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="page-shell">
      <section className="phone" aria-label="Calculator app demo">
        <div className="phone-status"><span>9:41</span><span>● ● ● ▰</span></div>
        {screen === "calculator" ? (
          <section className="calculator-screen">
            <header className="calculator-header">
              <span>Calculator</span>
              <button
                className="setup-link"
                type="button"
                onClick={() => {
                  setSetupError("");
                  setShowCodeSetup(true);
                }}
              >
                {unlockCode ? "Code settings" : "Set code"}
              </button>
            </header>
            <output className="calculator-display" aria-live="polite">
              {display}
            </output>
            <div className="keypad">
              {KEYS.map(([label, action]) => (
                <button
                  className={`key key-${action}`}
                  key={label}
                  type="button"
                  aria-label={label === "⌫" ? "Backspace" : label}
                  onClick={() => pressKey(label, action)}
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="calculator-note">
              {unlockCode
                ? "Enter your code and press = to open."
                : "Set a private code to enable Safe Space."}
            </p>
            {showCodeSetup && (
              <div className="modal-backdrop" role="presentation">
                <form className="setup-card" onSubmit={saveUnlockCode}>
                  <h1>{unlockCode ? "Change your code" : "Set your unlock code"}</h1>
                  <p>Choose 4–8 digits, then enter them on the calculator and press =.</p>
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
                      onChange={(event) => setNewCode(event.target.value.replace(/\D/g, ""))}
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
                      onChange={(event) => setConfirmCode(event.target.value.replace(/\D/g, ""))}
                    />
                  </label>
                  {setupError && <p className="form-error" role="alert">{setupError}</p>}
                  <div className="modal-actions">
                    <button className="button secondary" type="button" onClick={() => setShowCodeSetup(false)}>
                      Cancel
                    </button>
                    <button className="button primary" type="submit">Save code</button>
                  </div>
                  <p className="demo-note">Demo only: the code stays in memory and resets when this page reloads.</p>
                </form>
              </div>
            )}
          </section>
        ) : (
          <section className="safe-screen">
            <header className="safe-header">
              <div>
                <p className="eyebrow">SLANCHI · SAFE SPACE</p>
                <h1>{screen === "home" ? "You’re in control" : "Check report status"}</h1>
              </div>
              <button className="exit-button" type="button" onClick={exitToCalculator}>
                Exit
              </button>
            </header>
            {screen === "home" ? (
              <div className="home-content">
                <p className="privacy-note">
                  Your report details are not stored on this screen.
                </p>
                <button
                  className="feature-card"
                  type="button"
                  onClick={() => {
                    setScreen("status");
                    setStatusError("");
                    setStatusResult(null);
                  }}
                >
                  <span className="feature-icon">✓</span>
                  <span><strong>Check report status</strong><small>Use your case code</small></span>
                  <span className="chevron">›</span>
                </button>
                <button className="feature-card" type="button" onClick={exitToCalculator}>
                  <span className="feature-icon pale">⌂</span>
                  <span><strong>Return to calculator</strong><small>Exit Safe Space</small></span>
                  <span className="chevron">›</span>
                </button>
                <p className="demo-note home-demo-note">
                  Demo: Exit returns to this calculator screen; it cannot close or disguise the browser.
                </p>
              </div>
            ) : (
              <div className="status-content">
                <button className="back-link" type="button" onClick={() => {
                  setScreen("home");
                  setStatusError("");
                  setStatusResult(null);
                }}>
                  ‹ Back
                </button>
                <p className="status-intro">
                  Enter the code you received after sending a report. No name is needed.
                </p>
                <form className="status-form" onSubmit={checkStatus}>
                  <label htmlFor="case-code">Case code</label>
                  <input
                    autoCapitalize="characters"
                    autoComplete="off"
                    id="case-code"
                    maxLength={10}
                    placeholder="BE-7KQ-2XP"
                    spellCheck="false"
                    value={caseCode}
                    onChange={(event) => setCaseCode(event.target.value.toUpperCase())}
                  />
                  <button className="button primary check-button" disabled={loading} type="submit">
                    {loading ? "Checking…" : "Check status"}
                  </button>
                </form>
                {statusError && <p className="form-error status-error" role="alert">{statusError}</p>}
                {statusResult && (
                  <section className="status-result" aria-live="polite">
                    <p className="eyebrow">REPORT STATUS</p>
                    <h2>{statusResult.status}</h2>
                    <p className="status-time">
                      Last updated {new Date(statusResult.updated_at).toLocaleString()}
                    </p>
                    {statusResult.message && (
                      <div className="reply-card">
                        <strong>Message from your service</strong>
                        <p>{statusResult.message}</p>
                      </div>
                    )}
                  </section>
                )}
              </div>
            )}
          </section>
        )}
      </section>
      <p className="outside-note">
        Prototype only. Do not rely on this browser demo for secure concealment or emergency response.
      </p>
    </main>
  );
}

export default App;
