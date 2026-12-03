export default function CaseCode({ code, onNewReport }) {
  return (
    <div className="card">
      <h2>Report sent</h2>
      <p style={{ fontSize: 14, marginBottom: 4 }}>Your case code</p>
      <div className="case-code-box">{code}</div>
      <p className="case-note">
        Keep this code. It lets you check for a reply without giving your name.
      </p>
      <button className="btn-new" onClick={onNewReport} style={{ marginTop: 16 }}>
        Send another report
      </button>
    </div>
  );
}
