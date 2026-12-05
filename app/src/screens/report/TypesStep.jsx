import { useState } from 'react';
import { draftReport } from '../../api.js';
import Chip from '../../components/Chip.jsx';
import ErrorBanner from '../../components/ErrorBanner.jsx';
import { TRANSLATIONS } from '../../i18n.js';

const TYPES = ['physical', 'sexual', 'emotional', 'economic', 'online', 'stalking', 'sextortion'];

export default function TypesStep({ lang = 'en', types, details, onChange, onApplyDraft, onNext, onBack }) {
  const r = TRANSLATIONS[lang].report;
  const t = r.types;
  const [showAi, setShowAi] = useState(false);
  const [rawText, setRawText] = useState('');
  const [audioFile, setAudioFile] = useState(null);
  const [drafting, setDrafting] = useState(false);
  const [draftError, setDraftError] = useState(null);
  const [draftInfo, setDraftInfo] = useState(null);

  function toggle(typeKey) {
    onChange('types', types.includes(typeKey) ? types.filter(x => x !== typeKey) : [...types, typeKey]);
  }

  async function handleDraft() {
    setDraftError(null);
    setDraftInfo(null);
    setDrafting(true);
    try {
      const { ok, data } = await draftReport({ text: rawText.trim(), audioFile });
      if (ok) {
        onApplyDraft?.(data.draft);
        setDraftInfo(data);
      } else {
        setDraftError(data.detail || t.aiError);
      }
    } catch {
      setDraftError(t.aiNetError);
    } finally {
      setDrafting(false);
    }
  }

  return (
    <div className="page">
      <div className="card">
        <div className="toggle-row">
          <span>{t.aiPrompt}</span>
          <button
            type="button"
            className="btn-secondary"
            style={{ padding: '6px 12px' }}
            onClick={() => setShowAi(s => !s)}
          >
            {showAi ? t.aiHide : t.aiShow}
          </button>
        </div>

        {showAi && (
          <div style={{ marginTop: 10 }}>
            <p className="muted" style={{ marginBottom: 6 }}>
              {t.aiDesc}
            </p>
            <textarea
              rows={3}
              placeholder={t.aiPlaceholder}
              value={rawText}
              onChange={e => setRawText(e.target.value)}
              aria-label="AI draft text"
            />
            <input
              type="file"
              accept="audio/*"
              onChange={e => setAudioFile(e.target.files?.[0] ?? null)}
              style={{ marginTop: 8, fontSize: 13 }}
              aria-label="Audio file"
            />
            <button
              type="button"
              className="btn-primary"
              style={{ marginTop: 8 }}
              onClick={handleDraft}
              disabled={(!rawText.trim() && !audioFile) || drafting}
            >
              {drafting ? t.aiDrafting : t.aiDraftBtn}
            </button>

            <div style={{ marginTop: 8 }}>
              <ErrorBanner message={draftError} />
            </div>

            {draftInfo?.danger && (
              <div className="danger-banner" role="region" aria-label="Draft emergency hotlines" style={{ marginTop: 8 }}>
                <strong>
                  {lang === 'am'
                    ? 'አደጋ ውስጥ ከሆኑ እባክዎ አሁኑኑ ይደውሉ፡'
                    : 'If you are in immediate danger, please call now:'}
                </strong>
                <div className="call-row">
                  <a href="tel:991" className="btn-call">Call 991 — Police</a>
                  <a href="tel:907" className="btn-call">Call 907 — Ambulance</a>
                </div>
              </div>
            )}

            {draftInfo && (
              <div className="demo-banner" style={{ marginTop: 8 }}>
                {t.aiApplied}
                {draftInfo.missing?.length > 0 && (
                  <span> {t.aiMissing} {draftInfo.missing.join(', ')}.</span>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="card">
        <h2>{t.heading} <span className="req">{r.selectAll}</span></h2>
        <div className="chips">
          {TYPES.map(typeKey => (
            <Chip
              key={typeKey}
              label={t.labels[typeKey]}
              on={types.includes(typeKey)}
              onClick={() => toggle(typeKey)}
            />
          ))}
        </div>
      </div>

      <div className="card">
        <h2>{t.wordsHeading} <span className="opt">{r.optional}</span></h2>
        <textarea
          rows={4}
          placeholder={t.wordsPlaceholder}
          value={details}
          onChange={e => onChange('details', e.target.value)}
        />
      </div>

      <div className="step-nav">
        <button className="btn-secondary" onClick={onBack}>{r.back}</button>
        <button className="btn-primary" onClick={onNext} disabled={types.length === 0}>{r.continue}</button>
      </div>
    </div>
  );
}
