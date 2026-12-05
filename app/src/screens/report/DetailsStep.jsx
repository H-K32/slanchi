import Chip from '../../components/Chip.jsx';
import { TRANSLATIONS } from '../../i18n.js';

const REGION_KEYS = ['addis_ababa', 'adama', 'mekelle', 'other'];

export default function DetailsStep({ lang = 'en', form, types, onChange, onNext, onBack }) {
  const r = TRANSLATIONS[lang].report;
  const t = r.details;
  const showWithin72h = types.includes('sexual');

  return (
    <div className="page">
      <div className="card">
        <h2>{t.when} <span className="opt">{r.optional}</span></h2>
        <input
          type="text"
          placeholder={t.whenPlaceholder}
          value={form.when}
          onChange={e => onChange('when', e.target.value)}
        />
      </div>

      <div className="card">
        <h2>{t.where} <span className="opt">{r.optional}</span></h2>
        <input
          type="text"
          placeholder={t.wherePlaceholder}
          value={form.where}
          onChange={e => onChange('where', e.target.value)}
        />
      </div>

      <div className="card">
        <h2>{t.region} <span className="opt">{r.optional}</span></h2>
        <div className="chips">
          {REGION_KEYS.map(key => (
            <Chip
              key={key}
              label={t.regions[key]}
              on={form.region === key}
              onClick={() => onChange('region', form.region === key ? 'other' : key)}
            />
          ))}
        </div>
      </div>

      <div className="card">
        <div className="toggle-row">
          <span>{t.under18}</span>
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
            <span>{t.within72h}</span>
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
        <button className="btn-secondary" onClick={onBack}>{r.back}</button>
        <button className="btn-primary" onClick={onNext}>{r.continue}</button>
      </div>
    </div>
  );
}
