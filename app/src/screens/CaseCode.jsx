import { useState } from 'react';

export default function CaseCode({ code, onDone }) {
  const [hidden, setHidden] = useState(false);

  return (
    <div className="page">
      <div className="card">
        <h2>Report sent</h2>
        <p style={{ fontSize: 14, marginBottom: 8 }}>Your case code:</p>
        <div className="case-code-box" aria-live="polite">
          {hidden ? '••• ••• •••' : code}
        </div>
        <button
          type="button"
          className="btn-secondary"
          style={{ marginTop: 10 }}
          onClick={() => setHidden(h => !h)}
        >
          {hidden ? 'Show code' : 'Hide code'}
        </button>
        <p className="case-note" style={{ marginTop: 10 }}>
          Keep this code. It lets you check for a reply without giving your name.
        </p>
      </div>
      <button className="btn-primary" onClick={onDone}>Done</button>
    </div>
  );
}
