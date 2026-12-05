import { useEffect, useMemo, useState } from 'react';

// ── Disguise: fully working period tracker ─────────────────────────────────
// Same props contract as the old Calculator (openCode / onOpenCodeChange /
// onUnlock).  Enter the unlock code as the water amount and tap Add.

const DAY_MS    = 86400000;
const WATER_GOAL = 2000;

const PERIOD_KEY = 'tracker_period_days_v1';
const CYCLE_KEY  = 'tracker_cycle_len_v1';
const WATER_KEY  = 'tracker_water_v1';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function pad2(n) { return String(n).padStart(2, '0'); }
function ymd(d)  { return `${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())}`; }
function parseYmd(s) { const [y,m,d] = s.split('-').map(Number); return new Date(y,m-1,d); }
function addDays(date, n) { const d = new Date(date); d.setDate(d.getDate()+n); return d; }
function daysBetween(a, b) { return Math.round((b-a)/DAY_MS); }
function formatShort(date) { return date.toLocaleDateString('en',{month:'short',day:'numeric'}); }

function load(key, fallback) {
  try { const v = window.localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
  catch { return fallback; }
}
function save(key, v) { try { window.localStorage.setItem(key, JSON.stringify(v)); } catch {} }

// ── Cycle math ───────────────────────────────────────────────────────────────

function computeCycle(periodDays, cycleLenSetting) {
  const sorted = [...periodDays].sort();
  const starts = sorted.filter((day, i) =>
    i === 0 || daysBetween(parseYmd(sorted[i-1]), parseYmd(day)) > 1
  );
  const gaps = [];
  for (let i = 1; i < starts.length; i++) {
    const g = daysBetween(parseYmd(starts[i-1]), parseYmd(starts[i]));
    if (g >= 15 && g <= 60) gaps.push(g);
  }
  const avgCycle = gaps.length
    ? Math.round(gaps.reduce((a,b)=>a+b,0)/gaps.length)
    : cycleLenSetting;

  const today      = new Date();
  const pastStarts = starts.filter(s => parseYmd(s) <= today);
  const lastStart  = pastStarts.length ? parseYmd(pastStarts[pastStarts.length-1]) : null;

  let periodLength = 0;
  if (lastStart) {
    const key = ymd(lastStart);
    for (const d of sorted) if (d >= key) periodLength++;
  }
  const nextStart    = lastStart ? addDays(lastStart, avgCycle) : null;
  const fertileStart = nextStart ? addDays(nextStart, -16)      : null;
  const fertileEnd   = nextStart ? addDays(nextStart, -12)      : null;
  const cycleDay     = lastStart ? daysBetween(lastStart, today) + 1 : null;
  const daysUntil    = nextStart ? daysBetween(today, nextStart)     : null;

  return { sorted, avgCycle, lastStart, nextStart,
           fertileStart, fertileEnd, cycleDay, periodLength, daysUntil };
}

function dayClass(iso, cycle, todayIso) {
  const cls = ['pt-day'];
  if (cycle.sorted.includes(iso)) {
    cls.push('pt-period');
  } else if (cycle.nextStart) {
    const d       = parseYmd(iso);
    const nextEnd = addDays(cycle.nextStart, Math.max((cycle.periodLength||5)-1, 0));
    if (d >= cycle.nextStart && d <= nextEnd)              cls.push('pt-predicted');
    else if (cycle.fertileStart <= d && d <= cycle.fertileEnd) cls.push('pt-fertile');
  }
  if (iso === todayIso) cls.push('pt-today');
  return cls.join(' ');
}

// ── SVG arc ring ─────────────────────────────────────────────────────────────
const R    = 44;
const CIRC = 2 * Math.PI * R;   // ≈ 276.5

function CycleRing({ day, total }) {
  const pct  = total > 0 ? Math.min(1, day / total) : 0;
  const dash = `${(pct * CIRC).toFixed(1)} ${CIRC.toFixed(1)}`;
  return (
    <svg className="pt-ring-svg" viewBox="0 0 100 100" aria-hidden="true">
      <circle className="pt-ring-track" cx="50" cy="50" r={R} />
      <circle className="pt-ring-fill"  cx="50" cy="50" r={R}
        strokeDasharray={dash}
        transform="rotate(-90 50 50)" />
    </svg>
  );
}

// ── Component ────────────────────────────────────────────────────────────────

export default function PeriodTracker({ openCode, hasCode, onOpenCodeChange, onTryUnlock, onUnlock }) {
  const codeConfigured = hasCode ?? Boolean(openCode);
  const now      = new Date();
  const todayIso = ymd(now);

  const [viewMonth,       setViewMonth]       = useState(new Date(now.getFullYear(), now.getMonth(), 1));
  const [periodDays,      setPeriodDays]      = useState(() => load(PERIOD_KEY, []));
  const [cycleLenSetting, setCycleLenSetting] = useState(() => { const n=Number(load(CYCLE_KEY,28)); return(n>=21&&n<=45)?n:28; });
  const [water,           setWater]           = useState(() => { const v=load(WATER_KEY,null); return(v&&v.date&&typeof v.total==='number')?v:{date:todayIso,total:0}; });
  const [amount,          setAmount]          = useState('');
  const [waterNote,       setWaterNote]       = useState('');
  const [showSetup,       setShowSetup]       = useState(false);
  const [newCode,         setNewCode]         = useState('');
  const [confirmCode,     setConfirmCode]     = useState('');
  const [setupError,      setSetupError]      = useState('');

  const cycle = useMemo(() => computeCycle(periodDays, cycleLenSetting), [periodDays, cycleLenSetting]);

  useEffect(() => {
    if (water.date !== todayIso) setWater({ date: todayIso, total: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todayIso]);

  function toggleDay(iso) {
    setPeriodDays(prev => {
      const next = prev.includes(iso) ? prev.filter(d=>d!==iso) : [...prev,iso];
      save(PERIOD_KEY, next);
      return next;
    });
  }

  function adjustCycle(delta) {
    setCycleLenSetting(prev => {
      const next = Math.min(45, Math.max(21, prev+delta));
      save(CYCLE_KEY, next);
      return next;
    });
  }

  async function commitWater(raw) {
    const digits = String(raw).replace(/\D/g, '');
    if (!digits) return;
    if (onTryUnlock && codeConfigured) {
      const res = await onTryUnlock(digits);
      if (res.ok) {
        setAmount('');
        return;
      }
      if (res.lockedSeconds > 0) {
        setWaterNote(`Too many attempts. Try again in ${res.lockedSeconds}s.`);
        setAmount('');
        return;
      }
    } else if (openCode && digits === openCode) {
      setAmount('');
      onUnlock();
      return;
    }
    const ml = Number(digits);
    if (!Number.isFinite(ml) || ml < 1 || ml > 99999) {
      setWaterNote('Enter an amount between 1 and 99 999 ml.');
      return;
    }
    setWater(prev => {
      const base = prev.date === todayIso ? prev.total : 0;
      const next = { date: todayIso, total: base + ml };
      save(WATER_KEY, next);
      return next;
    });
    setWaterNote(`+${ml} ml logged`);
    setAmount('');
  }

  async function saveUnlockCode(e) {
    e.preventDefault();
    setSetupError('');
    if (!/^\d{4,8}$/.test(newCode))  { setSetupError('Choose a code with 4 to 8 digits.'); return; }
    if (newCode !== confirmCode)     { setSetupError('The codes do not match. Please try again.'); return; }
    await onOpenCodeChange(newCode);
    setNewCode(''); setConfirmCode(''); setShowSetup(false);
  }

  // Calendar helpers
  const monthLabel   = viewMonth.toLocaleDateString('en',{month:'long',year:'numeric'});
  const firstWeekday = viewMonth.getDay();
  const daysInMonth  = new Date(viewMonth.getFullYear(), viewMonth.getMonth()+1, 0).getDate();

  const waterToday = water.date === todayIso ? water.total : 0;
  const waterPct   = Math.min(100, Math.round(waterToday / WATER_GOAL * 100));

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="pt-screen">

      {/* Top bar */}
      <header className="pt-topbar">
        <span className="pt-brand"><span aria-hidden="true">•</span> Luna</span>
        <button className="pt-lock-link" type="button"
          onClick={() => { setSetupError(''); setShowSetup(true); }}>
          <svg width="13" height="13" viewBox="0 0 14 16" fill="none" aria-hidden="true" style={{marginRight:5,verticalAlign:'-1px'}}>
            <rect x="1" y="6" width="12" height="9" rx="2" stroke="currentColor" strokeWidth="1.4"/>
            <path d="M4 6V4a3 3 0 0 1 6 0v2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
          </svg>
          {codeConfigured ? 'Change unlock code' : 'Set unlock code'}
        </button>
      </header>

      <div className="pt-body">

        {/* ── Hydration bar ── */}
        <section className="pt-hydration-card">
          <div className="pt-hydration-row1">
            <span className="pt-hydration-label">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{marginRight:5,verticalAlign:'-2px'}}>
                <path d="M12 2C6 9 4 13 4 16a8 8 0 0 0 16 0c0-3-2-7-8-14Z" stroke="#0e3b3a" strokeWidth="1.6" fill="none"/>
              </svg>
              Hydration
            </span>
            <span className="pt-hydration-total">{waterToday} / {WATER_GOAL} ml</span>
          </div>
          <div className="pt-wbar" role="progressbar" aria-valuenow={waterToday} aria-valuemin={0} aria-valuemax={WATER_GOAL}>
            <div className="pt-wbar-fill" style={{width:`${waterPct}%`}} />
          </div>
          <div className="pt-hydration-controls">
            <button className="pt-quick" type="button" onClick={() => commitWater(250)}>+250</button>
            <button className="pt-quick" type="button" onClick={() => commitWater(500)}>+500</button>
            <input
              className="pt-ml-input"
              type="text" inputMode="numeric" placeholder="ml"
              value={amount} aria-label="Water amount (ml)"
              onChange={e => setAmount(e.target.value.replace(/\D/g,''))}
              onKeyDown={e => { if (e.key==='Enter') commitWater(amount); }}
              maxLength={8}
            />
            <button className="pt-add-btn" type="button" onClick={() => commitWater(amount)} disabled={!amount}>Add</button>
          </div>
          {waterNote && <p className="pt-wnote" role="status">{waterNote}</p>}
        </section>

        {/* ── Two-column main area ── */}
        <div className="pt-cols">

          {/* Left column */}
          <div className="pt-left">

            {/* Hero card */}
            <div className="pt-hero-card" aria-live="polite">
              <div className="pt-ring-wrap">
                <CycleRing day={cycle.cycleDay ?? 0} total={cycle.avgCycle} />
                <div className="pt-ring-label">
                  <span className="pt-rl-day">DAY</span>
                  <span className="pt-rl-num">{cycle.cycleDay ?? '—'}</span>
                </div>
              </div>
              <div className="pt-hero-text">
                {cycle.cycleDay ? (
                  <>
                    <p className="pt-hero-of">of your {cycle.avgCycle}-day cycle</p>
                    <p className="pt-hero-next">
                      Next period in <span className="pt-accent">{cycle.daysUntil > 0 ? cycle.daysUntil : 0} days</span>
                    </p>
                    <p className="pt-hero-exp">{cycle.nextStart ? `Expected ${formatShort(cycle.nextStart)}` : ''}</p>
                  </>
                ) : (
                  <>
                    <p className="pt-hero-of">Track your cycle</p>
                    <p className="pt-hero-next">Tap a day to <span className="pt-accent">mark your period</span></p>
                    <p className="pt-hero-exp">Predictions appear after your first entry</p>
                  </>
                )}
              </div>
            </div>

            {/* Stats card */}
            <div className="pt-stats-card">
              <div className="pt-tiles">
                <div className="pt-tile">
                  <span className="pt-tile-lbl">Average cycle</span>
                  <span className="pt-tile-val">{cycle.avgCycle} days</span>
                </div>
                <div className="pt-tile">
                  <span className="pt-tile-lbl">Next period</span>
                  <span className="pt-tile-val">{cycle.nextStart ? formatShort(cycle.nextStart) : '—'}</span>
                </div>
                <div className="pt-tile">
                  <span className="pt-tile-lbl">Fertile window</span>
                  <span className="pt-tile-val">
                    {cycle.fertileStart
                      ? `${formatShort(cycle.fertileStart)} – ${formatShort(cycle.fertileEnd)}`
                      : '—'}
                  </span>
                </div>
                <div className="pt-tile">
                  <span className="pt-tile-lbl">Last period</span>
                  <span className="pt-tile-val">{cycle.periodLength ? `${cycle.periodLength} days` : '—'}</span>
                </div>
              </div>
            </div>

            {/* Cycle length stepper */}
            <div className="pt-cyclectl">
              <span className="pt-cyclectl-lbl">Cycle length</span>
              <div className="pt-stepper">
                <button type="button" aria-label="Shorter cycle" onClick={() => adjustCycle(-1)}>−</button>
                <span>{cycleLenSetting} d</span>
                <button type="button" aria-label="Longer cycle" onClick={() => adjustCycle(1)}>+</button>
              </div>
            </div>

          </div>{/* /pt-left */}

          {/* Right column — calendar */}
          <div className="pt-right">
            <div className="pt-cal-card">
              <div className="pt-cal-head">
                <button type="button" className="pt-cal-nav" aria-label="Previous month"
                  onClick={() => setViewMonth(m => new Date(m.getFullYear(), m.getMonth()-1, 1))}>‹</button>
                <span className="pt-cal-title">{monthLabel}</span>
                <button type="button" className="pt-cal-nav" aria-label="Next month"
                  onClick={() => setViewMonth(m => new Date(m.getFullYear(), m.getMonth()+1, 1))}>›</button>
              </div>

              <div className="pt-weekdays" aria-hidden="true">
                {WEEKDAYS.map(w => <span key={w}>{w}</span>)}
              </div>

              <div className="pt-grid">
                {Array.from({length:firstWeekday}).map((_,i) =>
                  <span key={`b${i}`} className="pt-day pt-blank" />
                )}
                {Array.from({length:daysInMonth}).map((_,i) => {
                  const day = i+1;
                  const iso = `${viewMonth.getFullYear()}-${pad2(viewMonth.getMonth()+1)}-${pad2(day)}`;
                  return (
                    <button key={iso} type="button"
                      className={dayClass(iso, cycle, todayIso)}
                      aria-label={iso}
                      aria-pressed={periodDays.includes(iso)}
                      onClick={() => toggleDay(iso)}>
                      {day}
                    </button>
                  );
                })}
              </div>

              <div className="pt-legend">
                <span><i className="pt-dot pt-dot-p" aria-hidden="true"/>Period</span>
                <span><i className="pt-dot pt-dot-pr" aria-hidden="true"/>Predicted</span>
                <span><i className="pt-dot pt-dot-f" aria-hidden="true"/>Fertile</span>
              </div>
            </div>
          </div>{/* /pt-right */}

        </div>{/* /pt-cols */}

        {/* Bottom hint */}
        <p className="pt-hint">
          {codeConfigured
            ? 'Enter your code as your water amount and tap Add to open your private notes.'
            : 'Set an unlock code to keep your private notes close.'}
        </p>

      </div>{/* /pt-body */}

      {/* ── Unlock code setup overlay ── */}
      {showSetup && (
        <div className="pt-backdrop">
          <form className="pt-setup-card" onSubmit={saveUnlockCode}>
            <h1>{codeConfigured ? 'Change your unlock code' : 'Set your unlock code'}</h1>
            <p>Choose 4–8 digits. To open your private space, log this number as your water amount and tap Add.</p>
            <label>
              New code
              <input autoComplete="new-password" inputMode="numeric" maxLength={8}
                pattern="[0-9]{4,8}" required type="password" value={newCode}
                onChange={e => setNewCode(e.target.value.replace(/\D/g,''))} />
            </label>
            <label>
              Confirm code
              <input autoComplete="new-password" inputMode="numeric" maxLength={8}
                pattern="[0-9]{4,8}" required type="password" value={confirmCode}
                onChange={e => setConfirmCode(e.target.value.replace(/\D/g,''))} />
            </label>
            {setupError && <p className="pt-setup-err" role="alert">{setupError}</p>}
            <div className="pt-setup-actions">
              <button className="pt-s-cancel" type="button" onClick={() => setShowSetup(false)}>Cancel</button>
              <button className="pt-s-save"   type="submit">Save code</button>
            </div>
            <p className="pt-setup-note">Saved in this browser — no need to re-enter on refresh.</p>
          </form>
        </div>
      )}
    </div>
  );
}
