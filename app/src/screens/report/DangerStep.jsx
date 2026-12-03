export default function DangerStep({ inDanger, onChange, onNext }) {
  return (
    <div className="page">
      <div className="card">
        <h2>Are you in danger right now?</h2>
        <div className="chips" style={{ marginTop: 10 }}>
          <button type="button" className={`chip${inDanger === true ? ' on' : ''}`} onClick={() => onChange(true)}>Yes</button>
          <button type="button" className={`chip${inDanger === false ? ' on' : ''}`} onClick={() => onChange(false)}>No</button>
        </div>
      </div>

      {inDanger && (
        <div className="danger-banner">
          <p><strong>Call for help now:</strong></p>
          <div className="call-row">
            <a href="tel:991" className="btn-call">Call 991 — Police</a>
            <a href="tel:907" className="btn-call">Call 907 — Ambulance</a>
          </div>
          <p className="call-note">You can still send a report after calling.</p>
        </div>
      )}

      <button
        className="btn-primary"
        onClick={onNext}
        disabled={inDanger === null}
      >
        Continue
      </button>
    </div>
  );
}
