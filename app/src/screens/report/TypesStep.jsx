import Chip from '../../components/Chip.jsx';

const TYPES = ['physical', 'sexual', 'emotional', 'economic', 'online', 'stalking', 'sextortion'];

function label(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

export default function TypesStep({ types, details, onChange, onNext, onBack }) {
  function toggle(t) {
    onChange('types', types.includes(t) ? types.filter(x => x !== t) : [...types, t]);
  }

  return (
    <div className="page">
      <div className="card">
        <h2>What happened? <span className="req">Select all that apply</span></h2>
        <div className="chips">
          {TYPES.map(t => (
            <Chip key={t} label={label(t)} on={types.includes(t)} onClick={() => toggle(t)} />
          ))}
        </div>
      </div>

      <div className="card">
        <h2>In your own words <span className="opt">(optional)</span></h2>
        <textarea
          rows={4}
          placeholder="Tell us what happened…"
          value={details}
          onChange={e => onChange('details', e.target.value)}
        />
      </div>

      <div className="step-nav">
        <button className="btn-secondary" onClick={onBack}>Back</button>
        <button className="btn-primary" onClick={onNext} disabled={types.length === 0}>Continue</button>
      </div>
    </div>
  );
}
