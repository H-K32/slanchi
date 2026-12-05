import { useState } from 'react';
import { askQuestion } from '../api.js';
import Chip from '../components/Chip.jsx';
import ErrorBanner from '../components/ErrorBanner.jsx';

const EXAMPLES = {
  am: [
    'ነፃ የህግ ድጋፍ እንዴት ማግኘት እችላለሁ?',
    'በ72 ሰዓት ውስጥ የህክምና እርዳታ',
    'ሪፖርቴ ስም-አልባ ነው?',
  ],
  en: [
    'How can I get free legal help?',
    'Medical help within 72 hours',
    'Is my report anonymous?',
  ],
};

export default function Ask() {
  const [lang, setLang] = useState('am');
  const [question, setQuestion] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  async function handleAsk(textToAsk) {
    const q = (textToAsk ?? question).trim();
    if (!q) return;

    setError(null);
    setResult(null);
    setLoading(true);
    try {
      const { ok, data } = await askQuestion({ question: q, lang });
      if (ok) {
        setResult(data);
      } else {
        setError('Could not process your question. Please try again.');
      }
    } catch {
      setError('Could not reach the server. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }

  function handleExample(ex) {
    setQuestion(ex);
    handleAsk(ex);
  }

  return (
    <div className="page">
      <div className="card">
        <h2>{lang === 'am' ? 'በአማርኛ ወይም በእንግሊዝኛ ይጠይቁ' : 'Ask a question'}</h2>
        <div className="chips" style={{ marginBottom: 10 }}>
          <Chip label="አማርኛ" selected={lang === 'am'} onClick={() => setLang('am')} />
          <Chip label="English" selected={lang === 'en'} onClick={() => setLang('en')} />
        </div>

        <textarea
          rows={3}
          placeholder={
            lang === 'am'
              ? 'ጥያቄዎን እዚህ ይጻፉ...'
              : 'Type your question here...'
          }
          value={question}
          onChange={e => setQuestion(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleAsk();
            }
          }}
          aria-label="Question"
        />

        <div className="step-nav" style={{ marginTop: 10 }}>
          <button
            className="btn-primary"
            onClick={() => handleAsk()}
            disabled={!question.trim() || loading}
          >
            {loading
              ? (lang === 'am' ? 'በመፈለግ ላይ…' : 'Searching…')
              : (lang === 'am' ? 'ጠይቅ' : 'Ask')}
          </button>
          {(question || result || error) && (
            <button
              className="btn-secondary"
              type="button"
              onClick={() => {
                setQuestion('');
                setResult(null);
                setError(null);
              }}
            >
              {lang === 'am' ? 'አጽዳ' : 'Clear'}
            </button>
          )}
        </div>

        <div style={{ marginTop: 12 }}>
          <p className="muted" style={{ marginBottom: 6 }}>
            {lang === 'am' ? 'ምሳሌ ጥያቄዎች፡' : 'Example questions:'}
          </p>
          <div className="chips">
            {EXAMPLES[lang].map(ex => (
              <Chip key={ex} label={ex} selected={false} onClick={() => handleExample(ex)} />
            ))}
          </div>
        </div>
      </div>

      <ErrorBanner message={error} />

      {result?.danger && (
        <div className="danger-banner" role="region" aria-label="Emergency hotlines">
          <strong>
            {lang === 'am'
              ? 'አደጋ ውስጥ ከሆኑ እባክዎ አሁኑኑ ይደውሉ፡'
              : 'If you are in immediate danger, please call now:'}
          </strong>
          <div className="call-row">
            {result.hotlines.map(h => (
              <a key={h.id} className="btn-call" href={`tel:${h.phone}`}>
                {h.phone} — {h.name}
              </a>
            ))}
          </div>
        </div>
      )}

      {result && result.matched && (
        <div className="card">
          <h2>{lang === 'am' ? 'የተረጋገጠ መልስ' : 'Vetted answer'}</h2>
          <p>{result.answer}</p>
        </div>
      )}

      {result && !result.matched && (
        <div className="card">
          <h2>{lang === 'am' ? 'ቀጥታ ድጋፍ ያግኙ' : 'Talk to someone directly'}</h2>
          <p className="muted" style={{ marginBottom: 8 }}>
            {lang === 'am'
              ? 'ለዚህ ጥያቄ የተዘጋጀ መልስ አልተገኘም። እባክዎ ከታች ባሉት ነፃ መስመሮች ይደውሉ፡'
              : 'No exact vetted answer matched this question. Please call one of these support lines:'}
          </p>
          {result.hotlines.map(h => (
            <div key={h.id} className="contact-row">
              <div className="contact-name">{h.name}</div>
              {h.phone && (
                <a className="contact-phone" href={`tel:${h.phone}`}>
                  {h.phone}
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
