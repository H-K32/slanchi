import { useEffect, useMemo, useRef, useState } from 'react';
import { fetchDirectory } from '../api.js';
import ErrorBanner from '../components/ErrorBanner.jsx';
import RegionMap from '../components/RegionMap.jsx';
import { formatRegionName, normalizeCityKey } from '../utils/regions.js';
import { NEED_OPTIONS, recommendService } from '../recommend.js';

// Offline fallback matching data/directory.json schema
const FALLBACK = [
  { id: 'hotline-police',   name: 'Police Emergency',                    kind: 'hotline', region: 'national', phone: '991',  checked_online: '2026-12-03', verified_by_call: false },
  { id: 'hotline-redcross', name: 'Ethiopian Red Cross Ambulance',       kind: 'hotline', region: 'national', phone: '907',  checked_online: '2026-12-03', verified_by_call: false },
  { id: 'hotline-ewla',     name: 'Ethiopian Women Lawyers Association', kind: 'hotline', region: 'national', phone: '7711', checked_online: '2026-12-03', verified_by_call: false },
  { id: 'hotline-msi',      name: 'MSI Ethiopia',                        kind: 'hotline', region: 'national', phone: '8044', checked_online: '2026-12-03', verified_by_call: false },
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

      {!entry.verified_by_call && (
        <span className="unverified">Not yet verified by call</span>
      )}
    </div>
  );
}

export default function Directory({ lang = 'en' }) {
  const [region, setRegion] = useState('');
  const [search, setSearch] = useState('');
  const [need, setNeed] = useState('');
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
      if (e.region && e.region !== 'national') {
        counts[e.region] = (counts[e.region] ?? 0) + 1;
      }
    }
    return { regions: Object.keys(counts), regionCounts: counts };
  }, [entries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const selKey = normalizeCityKey(region);
    return entries.filter(e => {
      const matchesRegion =
        !selKey ||
        e.region === 'national' ||
        normalizeCityKey(e.region) === selKey;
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

  const hasLocalForSelected = useMemo(() => {
    const selKey = normalizeCityKey(region);
    if (!selKey) return true;
    return entries.some(e => e.region !== 'national' && normalizeCityKey(e.region) === selKey);
  }, [entries, region]);

  const recommendation = useMemo(
    () => recommendService(need, entries),
    [need, entries]
  );

  function handleNeedChange(nextNeed) {
    setNeed(nextNeed);
    const rec = recommendService(nextNeed, entries);
    if (!rec?.entry) {
      setHighlightedId(null);
      return;
    }
    const target = rec.entry;
    if (region && target.region !== 'national' && target.region !== region) {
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
                  className={`chip${region === r ? ' on' : ''}`}
                  onClick={() => setRegion(r)}
                >
                  {formatRegionName(r)}
                </button>
              ))}
            </div>
          </div>

          <ErrorBanner message={error} />

          {loading && <div className="card muted">Loading…</div>}

          {!loading && filtered.length === 0 && (
            <div className="card">
              <p className="muted">No matching services found.</p>
              {(search || region) && (
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ marginTop: 8 }}
                  onClick={() => { setSearch(''); setRegion(''); }}
                >
                  Clear filters
                </button>
              )}
            </div>
          )}

          {!loading && filtered.map(e => (
            <Entry
              key={e.id}
              entry={e}
              highlighted={highlightedId === e.id}
              cardRef={el => { cardRefs.current[e.id] = el; }}
            />
          ))}

          {!loading && !search.trim() && region && !hasLocalForSelected && (
            <div className="card muted" role="status">
              No local entries for {formatRegionName(region)} yet. National hotlines above work from anywhere.
            </div>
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

            {recommendation?.entry && (
              <div className="dir-rec-box" role="status">
                <p className="muted">{recommendation.note}</p>
                <p style={{ fontWeight: 700, marginTop: 4 }}>{recommendation.entry.name}</p>
                {recommendation.entry.phone ? (
                  <a href={`tel:${recommendation.entry.phone}`} className="btn-call-entry" style={{ marginTop: 6 }}>
                    Call {recommendation.entry.phone}
                  </a>
                ) : (
                  <p className="muted" style={{ marginTop: 4 }}>Phone number not listed yet</p>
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
