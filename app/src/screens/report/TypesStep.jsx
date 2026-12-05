import { useState } from 'react';
import { draftReport } from '../../api.js';
import Chip from '../../components/Chip.jsx';
import ErrorBanner from '../../components/ErrorBanner.jsx';

const TYPES = ['physical', 'sexual', 'emotional', 'economic', 'online', 'stalking', 'sextortion'];

function label(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

export default function TypesStep({ types, details, onChange, onApplyDraft, onNext, onBack }) {
  const [showAi, setShowAi] = useState(false);
  const [rawText, setRawText] = useState('');
  const [audioFile, setAudioFile] = useState(null);
  const [drafting, setDrafting] = useState(false);
  const [draftError, setDraftError] = useState(null);
  const [draftInfo, setDraftInfo] = useState(null);

  function toggle(t) {
    onChange('types', types.includes(t) ? types.filter(x => x !== t) : [...types, t]);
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
        setDraftError(data.detail || 'Could not draft report. Your text is kept below.');
      }
    } catch {
      setDraftError('Could not reach the server. Your text is kept below.');
    } finally {
      setDrafting(false);
    }
  }

  return (
    <div className="page">
      <div className="card">
        <div className="toggle-row">
          <span>Need help filling this out?</span>
          <button
            type="button"
            className="btn-secondary"
            style={{ padding: '6px 12px' }}
            onClick={() => setShowAi(s => !s)}
          >
            {showAi ? 'Hide AI helper' : 'Draft with AI'}
          </button>
        </div>

        {showAi && (
          <div style={{ marginTop: 10 }}>
            <p className="muted" style={{ marginBottom: 6 }}>
              Tell us in your own words (Amharic or English) or upload voice. You will review and edit everything before sending.
            </p>
            <textarea
              rows={3}
              placeholder="e.g. ትላንት ቤት ውስጥ ደበደበኝ ህክምና እፈልጋለሁ"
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
              {drafting ? 'Drafting…' : 'Draft report'}
            </button>

            <div style={{ marginTop: 8 }}>
              <ErrorBanner message={draftError} />
            </div>

            {draftInfo && (
              <div className="demo-banner" style={{ marginTop: 8 }}>
                Draft applied below — please review and edit.
                {draftInfo.missing?.length > 0 && (
                  <span> Still missing: {draftInfo.missing.join(', ')}.</span>
                )}
              </div>
            )}
          </div>
        )}
      </div>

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
