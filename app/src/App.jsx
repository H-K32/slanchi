import { useCallback, useEffect, useRef, useState } from 'react';
import PeriodTracker from './screens/PeriodTracker.jsx';
import Home from './screens/Home.jsx';
import ReportFlow from './screens/ReportFlow.jsx';
import CaseCode from './screens/CaseCode.jsx';
import CheckStatus from './screens/CheckStatus.jsx';
import Directory from './screens/Directory.jsx';
import Ask from './screens/Ask.jsx';
import ProviderDashboard from './screens/ProviderDashboard.jsx';
import TopBar from './components/TopBar.jsx';
import { TRANSLATIONS } from './i18n.js';
import { CALC_CODE_KEY, hashUnlockCode, parseStoredLock, verifyUnlockCode } from './utils/lock.js';
import './styles.css';

const IDLE_LOCK_MS = 60_000;
const BASE_LOCKOUT_MS = 30_000;
const MAX_ATTEMPTS = 5;

function readInitialLock() {
  try {
    return parseStoredLock(window.localStorage.getItem(CALC_CODE_KEY));
  } catch {
    return null;
  }
}

export default function App() {
  const isProviderRoute =
    typeof window !== 'undefined' &&
    (window.location.pathname === '/provider' || window.location.hash === '#provider');

  const [screen, setScreen] = useState('tracker');
  const [lang, setLang] = useState('en');
  const [caseCode, setCaseCode] = useState(null);
  const [lockRecord, setLockRecord] = useState(() => readInitialLock()?.record ?? null);
  const [sessionKey, setSessionKey] = useState(0);

  const wrongAttemptsRef = useRef(0);
  const lockoutTierRef = useRef(0);
  const lockUntilRef = useRef(0);
  const lastEscRef = useRef(0);

  // Migrate any legacy plaintext unlock code to a salted PBKDF2 hash on first load.
  // Also handles the pbkdf2:v1:<hex> format from unlockCode.js (treated as unknown
  // by parseStoredLock → returns null → no migration, app behaves as "no code set").
  useEffect(() => {
    const initial = readInitialLock();
    if (!initial?.isPlaintext) return;
    let cancelled = false;
    hashUnlockCode(initial.plaintext).then(record => {
      if (cancelled) return;
      try {
        window.localStorage.setItem(CALC_CODE_KEY, JSON.stringify(record));
      } catch {
        // Ignore storage errors in restricted contexts
      }
      setLockRecord(record);
    });
    return () => { cancelled = true; };
  }, []);

  const exit = useCallback(() => {
    setCaseCode(null);
    setSessionKey(k => k + 1);
    setScreen('tracker');
  }, []);

  // Auto-lock after 60s of inactivity, on tab hidden, and quick-exit on double Escape.
  useEffect(() => {
    if (isProviderRoute || screen === 'tracker') return undefined;

    let idleTimer = setTimeout(exit, IDLE_LOCK_MS);
    function resetIdle() {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(exit, IDLE_LOCK_MS);
    }

    function handleVisibility() {
      if (document.visibilityState === 'hidden') {
        exit();
      }
    }

    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        const now = Date.now();
        if (now - lastEscRef.current <= 1500) {
          lastEscRef.current = 0;
          exit();
          return;
        }
        lastEscRef.current = now;
      }
      resetIdle();
    }

    const events = ['mousemove', 'pointerdown', 'touchstart', 'scroll'];
    for (const ev of events) {
      window.addEventListener(ev, resetIdle, { passive: true });
    }
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clearTimeout(idleTimer);
      for (const ev of events) {
        window.removeEventListener(ev, resetIdle);
      }
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isProviderRoute, screen, exit]);

  async function updateOpenCode(nextCode) {
    const record = await hashUnlockCode(nextCode);
    setLockRecord(record);
    wrongAttemptsRef.current = 0;
    lockoutTierRef.current = 0;
    lockUntilRef.current = 0;
    try {
      window.localStorage.setItem(CALC_CODE_KEY, JSON.stringify(record));
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }

  async function handleTryUnlock(candidate) {
    if (!lockRecord) return { ok: false, lockedSeconds: 0 };

    const now = Date.now();
    if (now < lockUntilRef.current) {
      return { ok: false, lockedSeconds: Math.ceil((lockUntilRef.current - now) / 1000) };
    }

    const valid = await verifyUnlockCode(candidate, lockRecord);
    if (valid) {
      wrongAttemptsRef.current = 0;
      lockoutTierRef.current = 0;
      lockUntilRef.current = 0;
      setScreen('home');
      return { ok: true, lockedSeconds: 0 };
    }

    wrongAttemptsRef.current += 1;
    if (wrongAttemptsRef.current >= MAX_ATTEMPTS) {
      lockoutTierRef.current += 1;
      const waitMs = BASE_LOCKOUT_MS * 2 ** (lockoutTierRef.current - 1);
      lockUntilRef.current = Date.now() + waitMs;
      wrongAttemptsRef.current = 0;
      return { ok: false, lockedSeconds: Math.ceil(waitMs / 1000) };
    }

    return { ok: false, lockedSeconds: 0 };
  }

  if (isProviderRoute) {
    return (
      <div>
        <div className="topbar">
          <span className="topbar-title">Provider portal</span>
        </div>
        <ProviderDashboard />
      </div>
    );
  }

  function handleReportSuccess(code) {
    setCaseCode(code);
    setScreen('casecode');
  }

  return (
    <div key={sessionKey}>
      {screen === 'tracker' ? (
        <PeriodTracker
          hasCode={Boolean(lockRecord)}
          onOpenCodeChange={updateOpenCode}
          onTryUnlock={handleTryUnlock}
          onUnlock={() => setScreen('home')}
        />
      ) : (
        <>
          <TopBar
            title={TRANSLATIONS[lang].titles[screen] ?? TRANSLATIONS[lang].titles.home}
            lang={lang}
            onLangChange={setLang}
            onBack={screen !== 'home' ? () => setScreen('home') : undefined}
            onExit={exit}
          />
          {screen === 'home'      && <Home lang={lang} onNavigate={setScreen} />}
          {screen === 'report'    && <ReportFlow lang={lang} onSuccess={handleReportSuccess} />}
          {screen === 'casecode'  && <CaseCode lang={lang} code={caseCode} onDone={() => setScreen('home')} />}
          {screen === 'status'    && <CheckStatus lang={lang} />}
          {screen === 'directory' && <Directory lang={lang} />}
          {screen === 'ask'       && <Ask lang={lang} />}
        </>
      )}
    </div>
  );
}
