import { useEffect, useState } from 'react';
import { fetchDirectory } from '../api.js';
import ErrorBanner from '../components/ErrorBanner.jsx';
import { TRANSLATIONS } from '../i18n.js';

// Hardcoded fallback so hotlines show when backend is down
const FALLBACK = [
  { id: 'f-991',  name: 'Police Emergency',                    kind: 'hotline', phone: '991',  verified_by_call: false },
  { id: 'f-907',  name: 'Ethiopian Red Cross Ambulance',       kind: 'hotline', phone: '907',  verified_by_call: false },
  { id: 'f-7711', name: 'Ethiopian Women Lawyers Association', kind: 'hotline', phone: '7711', verified_by_call: false },
];

function Entry({ entry, t }) {
  return (
    <div className="dir-entry">
      <div className="dir-name">{entry.name}</div>
      <div className="dir-meta muted">
        {entry.kind === 'one_stop_centre' ? 'One Stop Centre' : 'Hotline'}
        {entry.region && entry.region !== 'national' ? ` · ${entry.region.replace('_', ' ')}` : ` · ${t.national}`}
      </div>
      {entry.phone
        ? <a href={`tel:${entry.phone}`} className="dir-phone">{entry.phone}</a>
        : <span className="muted">No checked number</span>
      }
      {!entry.verified_by_call && (
        <span className="unverified">{t.unverified}</span>
      )}
    </div>
  );
}

export default function Directory({ lang = 'en' }) {
  const t = TRANSLATIONS[lang].directory;
  const regions = [
    { value: '',            label: t.all },
    { value: 'addis_ababa', label: t.addisAbaba },
    { value: 'adama',       label: t.adama },
    { value: 'mekelle',     label: t.mekelle },
  ];
  const [region, setRegion] = useState('');
  const [entries, setEntries] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    fetchDirectory(region).then(({ ok, data }) => {
      if (cancelled) return;
      if (ok && Array.isArray(data)) {
        setEntries(data);
      } else {
        setError('Could not load the directory. Showing emergency numbers only.');
        setEntries(FALLBACK);
      }
    }).catch(() => {
      if (!cancelled) {
        setError('Could not reach the server. Showing emergency numbers only.');
        setEntries(FALLBACK);
      }
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });

    return () => { cancelled = true; };
  }, [region]);

  return (
    <div className="page">
      <div className="card">
        <h2>{lang === 'am' ? 'በክልል ይምረጡ' : 'Filter by region'}</h2>
        <div className="chips">
          {regions.map(r => (
            <button
              key={r.value}
              type="button"
              className={`chip${region === r.value ? ' on' : ''}`}
              onClick={() => setRegion(r.value)}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      <ErrorBanner message={error} />

      {loading && <div className="card muted">{t.loading}</div>}

      {!loading && entries && entries.map(e => <Entry key={e.id} entry={e} t={t} />)}
    </div>
  );
}
