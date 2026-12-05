import Chip from '../../components/Chip.jsx';
import { TRANSLATIONS } from '../../i18n.js';

const NEEDS = ['health', 'psychosocial', 'legal', 'safety'];

export default function NeedsStep({ lang = 'en', needs, onChange, onNext, onBack }) {
  const r = TRANSLATIONS[lang].report;
  const t = r.needs;

  function toggle(n) {
    onChange('needs', needs.includes(n) ? needs.filter(x => x !== n) : [...needs, n]);
  }

  return (
    <div className="page">
      <div className="card">
        <h2>{t.heading} <span className="req">{r.selectAll}</span></h2>
        <div className="chips">
          {NEEDS.map(n => (
            <Chip key={n} label={t.labels[n]} on={needs.includes(n)} onClick={() => toggle(n)} />
          ))}
        </div>
      </div>

      <div className="step-nav">
        <button className="btn-secondary" onClick={onBack}>{r.back}</button>
        <button className="btn-primary" onClick={onNext} disabled={needs.length === 0}>{r.continue}</button>
      </div>
    </div>
  );
}
