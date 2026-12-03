import { useState } from 'react';

const TYPES = ['physical', 'sexual', 'emotional', 'economic', 'online', 'stalking', 'sextortion'];
const NEEDS = ['health', 'psychosocial', 'legal', 'safety'];
const RECEIVERS = ['crisis_center', 'legal_aid', 'helpline', 'health_clinic'];
const RECEIVER_LABELS = {
  crisis_center: 'Crisis center',
  legal_aid: 'Legal aid',
  helpline: 'Helpline',
  health_clinic: 'Health clinic',
};

function label(s) {
  return s.charAt(0).toUpperCase() + s.slice(1).replace('_', ' ');
}

function ChipGroup({ options, selected, onToggle, single = false }) {
  return (
    <div className="chips">
      {options.map(opt => (
        <button
          key={opt}
          type="button"
          className={`chip${selected.includes(opt) ? ' on' : ''}`}
          onClick={() => onToggle(opt)}
        >
          {RECEIVER_LABELS[opt] ?? label(opt)}
        </button>
      ))}
    </div>
  );
}

const EMPTY = {
  types: [],
  when: '',
  where: '',
  details: '',
  needs: [],
  receiver: '',
  anonymous: true,
  contact: '',
  consent: false,
};

export default function ReportForm({ onSuccess }) {
  const [form, setForm] = useState(EMPTY);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);

  function toggleMulti(field, value) {
    setForm(f => ({
      ...f,
      [field]: f[field].includes(value)
        ? f[field].filter(v => v !== value)
        : [...f[field], value],
    }));
  }

  function toggleSingle(field, value) {
    setForm(f => ({ ...f, [field]: f[field] === value ? '' : value }));
  }

  function formatErrors(data) {
    return Object.entries(data)
      .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(' ') : v}`)
      .join('\n');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setSending(true);

    const body = {
      consent: form.consent,
      types: form.types,
      needs: form.needs,
      receiver: form.receiver,
      anonymous: form.anonymous,
      when: form.when || null,
      where: form.where || null,
      details: form.details || null,
      contact: form.anonymous ? null : (form.contact || null),
      evidence_ids: [],
    };

    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/reports/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await res.json();

      if (res.status === 201) {
        onSuccess(data.case_code);
      } else {
        setError(formatErrors(data));
      }
    } catch {
      setError('Could not reach the server. Please check your connection and try again.');
    } finally {
      setSending(false);
    }
  }

  const canSend = form.consent && !sending;

  return (
    <>
      {error && <div className="error-banner" role="alert" style={{ whiteSpace: 'pre-line' }}>{error}</div>}

      <form onSubmit={handleSubmit} style={{ display: 'contents' }}>

        <div className="card">
          <h2>What happened?</h2>
          <ChipGroup options={TYPES} selected={form.types} onToggle={v => toggleMulti('types', v)} />
        </div>

        <div className="card">
          <h2>When?</h2>
          <input
            type="text"
            placeholder="e.g. last night, two days ago (optional)"
            value={form.when}
            onChange={e => setForm(f => ({ ...f, when: e.target.value }))}
          />
        </div>

        <div className="card">
          <h2>Where?</h2>
          <input
            type="text"
            placeholder="Optional"
            value={form.where}
            onChange={e => setForm(f => ({ ...f, where: e.target.value }))}
          />
        </div>

        <div className="card">
          <h2>In your own words (optional)</h2>
          <textarea
            rows={4}
            placeholder="Tell us what happened…"
            value={form.details}
            onChange={e => setForm(f => ({ ...f, details: e.target.value }))}
          />
        </div>

        <div className="card">
          <h2>What do you need?</h2>
          <ChipGroup options={NEEDS} selected={form.needs} onToggle={v => toggleMulti('needs', v)} />
        </div>

        <div className="card">
          <h2>Who should receive it?</h2>
          <ChipGroup
            options={RECEIVERS}
            selected={form.receiver ? [form.receiver] : []}
            onToggle={v => toggleSingle('receiver', v)}
            single
          />
        </div>

        <div className="card">
          <div className="toggle-row">
            <span>Send anonymously</span>
            <button
              type="button"
              className={`switch${form.anonymous ? ' on' : ''}`}
              aria-pressed={form.anonymous}
              onClick={() => setForm(f => ({ ...f, anonymous: !f.anonymous }))}
            />
          </div>
          {!form.anonymous && (
            <input
              type="tel"
              placeholder="Phone or contact (optional)"
              value={form.contact}
              onChange={e => setForm(f => ({ ...f, contact: e.target.value }))}
            />
          )}
        </div>

        <div className="card">
          <label className="consent-row">
            <input
              type="checkbox"
              checked={form.consent}
              onChange={e => setForm(f => ({ ...f, consent: e.target.checked }))}
            />
            <span>I understand what will be shared and I consent to sending this report.</span>
          </label>
        </div>

        <button type="submit" className="btn-send" disabled={!canSend}>
          {sending ? 'Sending…' : 'Send report'}
        </button>

      </form>
    </>
  );
}
