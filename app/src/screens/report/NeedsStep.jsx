import Chip from '../../components/Chip.jsx';

const NEEDS = ['health', 'psychosocial', 'legal', 'safety'];

function label(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

export default function NeedsStep({ needs, onChange, onNext, onBack }) {
  function toggle(n) {
    onChange('needs', needs.includes(n) ? needs.filter(x => x !== n) : [...needs, n]);
  }

  return (
    <div className="page">
      <div className="card">
        <h2>What do you need? <span className="req">Select all that apply</span></h2>
        <div className="chips">
          {NEEDS.map(n => (
            <Chip key={n} label={label(n)} on={needs.includes(n)} onClick={() => toggle(n)} />
          ))}
        </div>
      </div>

      <div className="step-nav">
        <button className="btn-secondary" onClick={onBack}>Back</button>
        <button className="btn-primary" onClick={onNext} disabled={needs.length === 0}>Continue</button>
      </div>
    </div>
  );
}
