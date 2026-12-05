import { useEffect, useMemo, useRef, useState } from 'react';
import { fetchDirectory } from '../api.js';
import ErrorBanner from '../components/ErrorBanner.jsx';
import RegionMap from '../components/RegionMap.jsx';
import { NEED_OPTIONS, recommend } from '../recommend.js';
import { formatRegionName, normalizeCityKey } from '../utils/regions.js';

// Offline fallback matching data/directory.json schema
const FALLBACK = [
  { id: 'hotline-police',   name: 'Police Emergency',                    kind: 'hotline', region: 'National', phone: '991',  checked_online: true, verified_by_call: false, verified_at: null, tags: ['danger', 'abuse'] },
  { id: 'hotline-redcross', name: 'Ethiopian Red Cross Ambulance',       kind: 'hotline', region: 'National', phone: '907',  checked_online: true, verified_by_call: false, verified_at: null, tags: ['medical'] },
  { id: 'hotline-ewla',     name: 'Ethiopian Women Lawyers Association (national GBV hotline)', kind: 'hotline', region: 'National', phone: '7711', checked_online: true, verified_by_call: false, verified_at: null, tags: ['legal', 'abuse'] },
  { id: 'hotline-msi',      name: 'MSI Ethiopia',                        kind: 'hotline', region: 'National', phone: '8044', checked_online: true, verified_by_call: false, verified_at: null, tags: ['reproductive', 'medical'] },
];

function normalizeEntry(raw) {
  return {
    ...raw,
    verified_by_call: Boolean(raw.verified_by_call),
    tags: Array.isArray(raw.tags) ? raw.tags : [],
  };
}

function Entry({ entry, highlighted, cardRef }) {
  const regionLabel = formatRegionName(entry.region);
  return (
    <div
      ref={cardRef}
      className={`dir-entry${highlighted ? ' highlighted' : ''}`}
    >
      <div className="dir-entry-top">
        <div>
          <div className="dir-name">{entry.name}</div>
          <div className="dir-meta muted">
            {entry.kind === 'one_stop_centre' ? 'One Stop Centre' : 'Hotline'}
            {regionLabel ? ` · ${regionLabel}` : ''}
          </div>
        </div>
        {entry.phone && (
          <a href={`tel:${entry.phone}`} className="btn-call-entry">
            Call {entry.phone}
          </a>
        )}
      </div>

      {!entry.phone && (
        <p className="muted" style={{ marginTop: 4 }}>Phone number not listed yet</p>
      )}

      {entry.notes && (
        <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>{entry.notes}</p>
      )}

      {entry.verified_by_call && entry.verified_at ? (
        <span className="unverified" style={{ background: '#dcefe6', color: '#14543a' }}>
          Verified by call on {entry.verified_at}
        </span>
      ) : !entry.verified_by_call ? (
        <span className="unverified">Not yet verified by call</span>
      ) : null}
    </div>
  );
}

export default function Directory({ lang = 'en' }) {
  const [region, setRegion] = useState('');
  const [search, setSearch] = useState('');
  const [need, setNeed] = useState('');
  const [needText, setNeedText] = useState('');
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [highlightedId, setHighlightedId] = useState(null);
  const cardRefs = useRef({});

  useEffect(() => {
    let cancelled = false;

    fetchDirectory().then(({ ok, data }) => {
      if (cancelled) return;
      if (ok && Array.isArray(data)) {
        setEntries(data.map(normalizeEntry));
      } else {
        setError('Could not load the directory. Showing emergency numbers only.');
        setEntries(FALLBACK.map(normalizeEntry));
      }
    }).catch(() => {
      if (!cancelled) {
        setError('Could not reach the server. Showing emergency numbers only.');
        setEntries(FALLBACK.map(normalizeEntry));
      }
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });

    return () => { cancelled = true; };
  }, []);

  const { regions, regionCounts } = useMemo(() => {
    const counts = {};
    for (const e of entries) {
      if (e.region && normalizeCityKey(e.region) !== 'national') {
        counts[e.region] = (counts[e.region] ?? 0) + 1;
      }
    }
    return { regions: Object.keys(counts), regionCounts: counts };
  }, [entries]);

  const nationalEntries = useMemo(
    () => entries.filter(e => normalizeCityKey(e.region) === 'national'),
    [entries]
  );

  const hasLocalForSelected = useMemo(() => {
    const selKey = normalizeCityKey(region);
    if (!selKey) return true;
    return entries.some(e => normalizeCityKey(e.region) !== 'national' && normalizeCityKey(e.region) === selKey);
  }, [entries, region]);

  const filteredLocal = useMemo(() => {
    const q = search.trim().toLowerCase();
    const selKey = normalizeCityKey(region);
    return entries.filter(e => {
      if (normalizeCityKey(e.region) === 'national') return false;
      const matchesRegion = !selKey || normalizeCityKey(e.region) === selKey;
      if (!matchesRegion) return false;
      if (!q) return true;
      const city = formatRegionName(e.region).toLowerCase();
      return (
        e.name.toLowerCase().includes(q) ||
        city.includes(q) ||
        (e.phone && e.phone.toLowerCase().includes(q))
      );
    });
  }, [entries, region, search]);

  const activeInput = needText.trim() || need;
  const recommendation = useMemo(() => {
    if (!activeInput && !(region && !hasLocalForSelected)) return null;
    return recommend(activeInput, entries, region);
  }, [activeInput, entries, region, hasLocalForSelected]);

  function highlightEntry(target) {
    if (!target) {
      setHighlightedId(null);
      return;
    }
    if (region && normalizeCityKey(target.region) !== 'national' && normalizeCityKey(target.region) !== normalizeCityKey(region)) {
      setRegion('');
    }
    setSearch('');
    setHighlightedId(target.id);
    setTimeout(() => {
      const el = cardRefs.current[target.id];
      if (el && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 0);
  }

  function handleNeedChange(nextNeed) {
    setNeed(nextNeed);
    setNeedText('');
    if (!nextNeed) {
      setHighlightedId(null);
      return;
    }
    const rec = recommend(nextNeed, entries, region);
    highlightEntry(rec.picks[0]?.entry);
  }

  function handleNeedTextChange(text) {
    setNeedText(text);
    if (text.trim()) setNeed('');
    const rec = recommend(text, entries, region);
    if (rec.picks[0]?.entry) {
      setHighlightedId(rec.picks[0].entry.id);
    } else {
      setHighlightedId(null);
    }
  }

  return (
    <div className="dir-page">
      <div className="dir-layout">
        <div className="dir-main">
          <div className="card">
            <h2>{lang === 'am' ? 'ይፈልጉ' : 'Search services'}</h2>
            <input
              type="text"
              placeholder={lang === 'am' ? 'በስም፣ ከተማ ወይም ስልክ ይፈልጉ…' : 'Search by name, city or phone number…'}
              value={search}
              onChange={e => {
                const next = e.target.value;
                setSearch(next);
                if (next.trim() && region && !hasLocalForSelected) {
                  setRegion('');
                }
              }}
              aria-label="Search directory"
            />
            <div className="chips" style={{ marginTop: 10 }}>
              <button
                type="button"
                className={`chip${region === '' ? ' on' : ''}`}
                onClick={() => setRegion('')}
              >
                All
              </button>
              {regions.map(r => (
                <button
                  key={r}
                  type="button"
                  className={`chip${normalizeCityKey(region) === normalizeCityKey(r) ? ' on' : ''}`}
                  onClick={() => setRegion(r)}
                >
                  {formatRegionName(r)}
                </button>
              ))}
            </div>
          </div>

          <ErrorBanner message={error} />

          {loading && <div className="card muted">Loading…</div>}

          {!loading && !search.trim() && region && !hasLocalForSelected && (
            <div className="card muted" role="status">
              No confirmed local service listed for {formatRegionName(region)}.
            </div>
          )}

          {!loading && filteredLocal.length === 0 && search.trim() && (
            <div className="card">
              <p className="muted">No matching services found.</p>
              <button
                type="button"
                className="btn-secondary"
                style={{ marginTop: 8 }}
                onClick={() => { setSearch(''); setRegion(''); }}
              >
                Clear filters
              </button>
            </div>
          )}

          {!loading && filteredLocal.map(e => (
            <Entry
              key={e.id}
              entry={e}
              highlighted={highlightedId === e.id}
              cardRef={el => { cardRefs.current[e.id] = el; }}
            />
          ))}

          {!loading && nationalEntries.length > 0 && (
            <>
              <div className="card" style={{ paddingBottom: 10 }}>
                <h2 style={{ marginBottom: 0 }}>Call now (works from anywhere)</h2>
              </div>
              {nationalEntries.map(e => (
                <Entry
                  key={e.id}
                  entry={e}
                  highlighted={highlightedId === e.id}
                  cardRef={el => { cardRefs.current[e.id] = el; }}
                />
              ))}
            </>
          )}
        </div>

        <aside className="dir-side">
          <div className="card">
            <h2>Regions map</h2>
            <RegionMap
              regions={regions}
              counts={regionCounts}
              selectedRegion={region}
              onSelectRegion={setRegion}
            />
          </div>

          <div className="card">
            <h2>Find who to call first</h2>
            <label className="muted" htmlFor="need-select">What do you need right now?</label>
            <select
              id="need-select"
              className="dir-select"
              value={need}
              onChange={e => handleNeedChange(e.target.value)}
            >
              <option value="">Choose an option…</option>
              {NEED_OPTIONS.map(o => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>

            <label className="muted" htmlFor="need-text" style={{ display: 'block', marginTop: 10 }}>
              Or describe what&rsquo;s happening, in Amharic or English
            </label>
            <input
              id="need-text"
              type="text"
              placeholder="e.g. he hit me, ድብደባ, ህክምና..."
              value={needText}
              onChange={e => handleNeedTextChange(e.target.value)}
              style={{ marginTop: 4 }}
            />

            {recommendation && (
              <div className="dir-rec-box" role="status">
                {recommendation.urgent && (
                  <div className="call-row" style={{ marginTop: 0, marginBottom: 8 }}>
                    <a href="tel:991" className="btn-call">Call 991 now</a>
                    <a href="tel:907" className="btn-call">Call 907 if you are hurt</a>
                  </div>
                )}

                {recommendation.fallbackMessage && (
                  <p style={{ marginBottom: 8 }}>{recommendation.fallbackMessage}</p>
                )}

                {recommendation.picks.map(({ entry, reason }) => (
                  <div key={entry.id} className="contact-row">
                    <div className="contact-name">{entry.name}</div>
                    <div className="contact-reason muted">{reason}</div>
                    {entry.phone ? (
                      <a href={`tel:${entry.phone}`} className="btn-call-entry" style={{ marginTop: 4 }}>
                        Call {entry.phone}
                      </a>
                    ) : (
                      <span className="muted">Phone number not listed yet</span>
                    )}
                  </div>
                ))}

                {recommendation.nearest.length > 0 && (
                  <div style={{ marginTop: 10 }}>
                    {recommendation.nearest.map(n => (
                      <div key={n.region} className="contact-row">
                        <div>
                          Nearest: <strong>{n.name}</strong>, about {n.distanceKm} km, {n.count} {n.count === 1 ? 'service' : 'services'}
                        </div>
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ marginTop: 6, padding: '5px 10px', fontSize: 12 }}
                          onClick={() => setRegion(n.region)}
                        >
                          Show {n.name}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>

      <div className="card dir-closing">
        <h2>You are not alone</h2>
        <p style={{ fontSize: 14 }}>
          If someone is in immediate danger, call <a href="tel:991"><strong>991</strong></a> (police) or{' '}
          <a href="tel:907"><strong>907</strong></a> (ambulance) first. Numbers marked{' '}
          <strong>&ldquo;Not yet verified by call&rdquo;</strong> may have changed, so try another if one doesn&rsquo;t connect.
        </p>
        <p className="muted" style={{ fontSize: 11, marginTop: 8 }}>
          Boundaries: geoBoundaries
        </p>
      </div>
    </div>
  );
}
