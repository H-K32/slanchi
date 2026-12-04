import Chip from '../../components/Chip.jsx';

const REGIONS = [
  { value: 'addis_ababa', label: 'Addis Ababa' },
  { value: 'adama',       label: 'Adama' },
  { value: 'mekelle',     label: 'Mekelle' },
  { value: 'other',       label: 'Other' },
];

export default function DetailsStep({ form, types, onChange, onNext, onBack }) {
  const showWithin72h = types.includes('sexual');

  return (
    <div className="page">
      <div className="card">
        <h2>When? <span className="opt">(optional)</span></h2>
        <input
          type="text"
          placeholder="e.g. last night, two days ago"
          value={form.when}
          onChange={e => onChange('when', e.target.value)}
        />
      </div>

      <div className="card">
        <h2>Where? <span className="opt">(optional)</span></h2>
        <input
          type="text"
          placeholder="Optional"
          value={form.where}
          onChange={e => onChange('where', e.target.value)}
        />
      </div>

      <div className="card">
        <h2>Region <span className="opt">(optional)</span></h2>
        <div className="chips">
          {REGIONS.map(r => (
            <Chip
              key={r.value}
              label={r.label}
              on={form.region === r.value}
              onClick={() => onChange('region', form.region === r.value ? 'other' : r.value)}
            />
          ))}
        </div>
      </div>

      <div className="card">
        <div className="toggle-row">
          <span>Under 18</span>
          <button
            type="button"
            className={`switch${form.under_18 ? ' on' : ''}`}
            aria-pressed={form.under_18}
            onClick={() => onChange('under_18', !form.under_18)}
          />
        </div>
      </div>

      {showWithin72h && (
        <div className="card">
          <div className="toggle-row">
            <span>Did this happen within the last 72 hours?</span>
            <button
              type="button"
              className={`switch${form.within_72h ? ' on' : ''}`}
              aria-pressed={form.within_72h}
              onClick={() => onChange('within_72h', !form.within_72h)}
            />
          </div>
        </div>
      )}

      <div className="step-nav">
        <button className="btn-secondary" onClick={onBack}>Back</button>
        <button className="btn-primary" onClick={onNext}>Continue</button>
      </div>
    </div>
  );
}
