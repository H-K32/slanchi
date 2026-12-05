# Slanchi Security, Privacy, AI, Reach, Data & Engineering Audit

Generated without modifying code. Each checklist item is rated **done**, **partial**, or **missing**, with the proving file(s) and a one-line fix for anything partial or missing.

---

## 1. Safety & Privacy

| Item | Status | Proof | One-line fix |
|---|---|---|---|
| **Disguise (name, icon, titles, manifest)** | **partial** | `app/index.html` sets `<title>Calculator</title>` and `/favicon.svg`, while the disguise UI in `app/src/screens/PeriodTracker.jsx` is named `"Luna"`; there is no `manifest.webmanifest` in `app/public/`. | Align `app/index.html` `<title>`, `app/public/favicon.svg`, and a `manifest.webmanifest` to match the `"Luna"` disguise consistently. |
| **Quick exit** | **done** | `app/src/components/TopBar.jsx` and `app/src/App.jsx` (`exit()` clears `caseCode`, increments `sessionKey` to wipe all Safe Space state, and returns to `PeriodTracker`). | — |
| **Auto-lock** | **missing** | `app/src/App.jsx` has no inactivity timer, `visibilitychange`, or `blur` listener to lock Safe Space automatically. | Add a `visibilitychange` / idle timeout hook in `app/src/App.jsx` that calls `exit()` after inactivity or tab backgrounding. |
| **Encryption of locally stored drafts & codes** | **missing** | `app/src/App.jsx` stores `openCode` in plaintext under `localStorage['calc_pref_v1']` (drafts are not persisted). | Store only a salted SHA-256 hash of `openCode` in `localStorage` and compare hashes on unlock. |
| **What is stored in `localStorage` / `IndexedDB`** | **done** | `app/src/App.jsx` (`calc_pref_v1` for unlock code) and `app/src/screens/PeriodTracker.jsx` (`tracker_period_days_v1`, `tracker_cycle_len_v1`, `tracker_water_v1`); `IndexedDB` is unused; report drafts/contents are never stored (verified in `app/src/__tests__/app.test.jsx`). | — |
| **Duress or decoy mode** | **missing** | `app/src/screens/PeriodTracker.jsx` only checks `amount === openCode`; there is no secondary duress code or decoy Safe Space. | Add an optional secondary duress code in `PeriodTracker.jsx` that opens an empty/decoy view or wipes `calc_pref_v1`. |
| **Third-party requests (fonts, CDNs, analytics)** | **done** | `app/index.html`, `app/src/styles.css`, `app/src/components/RegionMap.jsx`, and `app/src/data/ethiopia.json` use system fonts and bundled local assets only (no external fonts, CDNs, or analytics). | — |
| **CSP headers** | **missing** | Neither `app/index.html` nor `api/config/settings.py` sets a `Content-Security-Policy` header or `<meta>` tag. | Add a strict `Content-Security-Policy` (`default-src 'self'; connect-src 'self' ...`) via Django middleware and/or `app/index.html`. |
| **Case-code format & entropy** | **done** | `api/reports/utils.py` uses `secrets.choice` over a 32-char unambiguous alphabet (`A-Z` minus `O/I`, `2-9`) for `BE-XXX-XXX` (`32^6 = 1,073,741,824` = 30 bits) with DB uniqueness retry. | — |
| **Rate limiting on status checks** | **done** | `api/reports/views.py` (`ReportStatusView` uses `StatusThrottle`, `10/min` per IP in `api/config/settings.py`, tested in `api/reports/tests_session2.py`). | — |
| **What personal data the server stores or logs** | **partial** | `api/reports/serializers.py` strips `contact` when `anonymous=True` and `api/assistant/views.py` does not log AI bodies, but `when`, `where`, `details`, and non-anonymous `contact` are stored unencrypted in SQLite (`api/reports/models.py`) and Django's default access/error logs are not explicitly filtered. | Configure Django `LOGGING` to suppress request/IP/body details on `/api/reports/` and `/api/ai/`, and encrypt sensitive columns before production. |
| **Data retention** | **missing** | `api/reports/models.py` stores reports indefinitely with no TTL, purge job, or retention policy. | Add a scheduled Django management command to purge or anonymize reports older than a defined retention window (e.g. 90 days). |

---

## 2. AI

| Item | Status | Proof | One-line fix |
|---|---|---|---|
| **Where danger words are matched** | **partial** | Server-side in `ai/ask.py` (`detect_danger`) for `POST /api/ai/ask/`, and client-side via `matchNeed` in `app/src/recommendKeywords.js` for Directory; `POST /api/ai/draft/` (`ai/draft.py`) does not run `detect_danger` or return a `danger` flag. | Call `detect_danger()` inside `ai/draft.py` (`POST /api/ai/draft/`) and return `danger: bool` + emergency hotlines when triggered. |
| **What text is sent to LLM & Hasab, and redaction** | **partial** | `ai/ask.py` and `ai/draft.py` send the raw `question`/`text`/`audio` directly to `LLM_API_URL` / `HASAB_API_URL` without PII/phone/name redaction when API keys are set. | Add a regex redaction helper in `ai/` to mask phone numbers and names before sending text to external `LLM_API_URL`. |
| **Behavior when AI or voice fails** | **partial** | `ai/ask.py` falls back to local keyword matching and `ai/draft.py` falls back to local rule extraction on LLM failure; however, audio upload returns HTTP `503` when `HASAB_API_KEY` is blank (`api/assistant/views.py`) and `Ask.jsx` shows a generic error on non-2xx responses. | Support graceful client fallback (or browser speech-to-text hint) when `POST /api/ai/draft/` returns `503` for audio. |
| **Tests for Amharic & English messages** | **done** | `api/assistant/tests.py` tests Amharic & English `ask` and `draft` (including danger words); `app/src/__tests__/app.test.jsx` tests `AMH`/`ENG` UI switching, Amharic `Ask`, and `recommend()` with `"he beat me"` and `"ድብደባ"`. | — |
| **Any place AI could say the user is safe** | **done** | `ai/ask.py` returns only vetted card text from `ai/qa_cards.json`, `ai/draft.py` extracts structured fields only, and `app/src/recommend.js` is tested in `app/src/__tests__/app.test.jsx` to never contain `"safe"`. | — |

---

## 3. Reach

| Item | Status | Proof | One-line fix |
|---|---|---|---|
| **Languages supported** | **partial** | Top-bar `AMH` / `ENG` switch in `app/src/i18n.js` covers Home, Report flow, Check status, Directory headings, Case code, and Ask; however, `Directory.jsx` card labels/recommender strings, `PeriodTracker.jsx`, and `ProviderDashboard.jsx` are English-only, and Afaan Oromo / Tigrigna are not supported. | Move remaining `Directory.jsx` and `recommend.js` strings into `app/src/i18n.js` and add Afaan Oromo (`om`) / Tigrigna (`ti`) translations. |
| **Offline support (service worker, caching)** | **partial** | `app/src/data/ethiopia.json`, `app/src/data/cities.js`, `app/src/components/RegionMap.jsx`, and `FALLBACK` in `app/src/screens/Directory.jsx` work offline once loaded, but there is no service worker or PWA cache so a cold offline reload fails. | Add a Vite PWA/service worker that caches the app shell and static `directory.json` (while excluding `/api/reports/` and `/api/ai/`). |
| **Low-literacy features** | **partial** | `app/src/screens/Home.jsx` uses icon tiles, `app/src/screens/report/*` uses chip selectors, `app/src/screens/Ask.jsx` has tappable example chips, and `TypesStep.jsx` accepts audio upload; there is no text-to-speech playback or in-app mic recorder yet. | Add an in-browser `MediaRecorder` button in `TypesStep.jsx` and optional Web Speech synthesis (`speechSynthesis`) for reading answers aloud. |

---

## 4. Data

| Item | Status | Proof | One-line fix |
|---|---|---|---|
| **Directory verification fields & expiry handling** | **partial** | `data/directory.json` has `checked_online`, `verified_by_call`, `verified_at`, `source`, `notes`, and `app/src/screens/Directory.jsx` renders `"Not yet verified by call"` or `"Verified by call on <date>"`; there is no staleness/expiry check on `verified_at`. | Flag entries whose `verified_at` is older than e.g. 90 days as `"Verification due for re-check"` in `Directory.jsx`. |
| **Provider page data minimization** | **done** | `api/reports/views.py` (`ProviderReportListView`) scopes reports strictly to the authenticated `receiver` via `X-Provider-Key`, and `api/reports/serializers.py` (`ProviderReportSerializer`) sets `contact` to `None` when `anonymous=True`. | — |
| **Consent screens before sending** | **done** | `app/src/screens/report/SendStep.jsx` requires ticking the explicit consent checkbox before enabling `"Send report"`, and `api/reports/serializers.py` rejects any `POST /api/reports/` without `consent: true`. | — |

---

## 5. Engineering

| Item | Status | Proof | One-line fix |
|---|---|---|---|
| **Test coverage** | **partial** | `115` Django tests (`api/reports/tests*.py`, `api/assistant/tests.py`) and `30` Vitest tests (`app/src/__tests__/app.test.jsx`) pass; however, `api/directory/tests.py` and `api/suggestions/tests.py` are empty stubs and there is no coverage threshold check in CI. | Run `coverage` / `vitest --coverage` and add tests for `SuggestionsStep` error states and `RegionMap` pointer pan/pinch. |
| **CI config** | **missing** | `.github/` does not exist in the repository (`Test-Path slanchi\.github` is `False`). | Add `.github/workflows/ci.yml` to run `manage.py test`, `npm test`, `npm run lint`, and `npm run build` on every push and PR. |
| **Secret handling (`.env`, `.gitignore`)** | **done** | `.gitignore` ignores `.env` and `*.pem`; `api/config/settings.py` and `api/reports/views.py` read secrets via `python-decouple`; `.env.example` contains placeholders only. | — |
| **README accuracy** | **partial** | `README.md` still describes the disguise as `"a working calculator"` (now replaced by the `"Luna"` period tracker in `app/src/screens/PeriodTracker.jsx`), claims unlock code resets on refresh (now saved in `localStorage`), and omits `assistant/` and `feature/report` setup details. | Update `README.md` to reflect the `"Luna"` period tracker disguise, `localStorage` unlock persistence, and `api/assistant/` endpoints. |
| **`docs/api-contract.md` up to date** | **partial** | `docs/api-contract.md` still marks `Provider` and `AI` as `"not yet built"` and uses lowercase `addis_ababa` / `national` examples instead of the current Title Case `region` values, `verified_at`/`source`/`notes`, and per-receiver `GET /api/provider/me/`. | Sync `docs/api-contract.md` with `docs/api.md` (documenting `GET /api/provider/me/`, per-receiver keys, and updated `directory.json` fields). |

---

## Top 5 Most Important Fixes (Prioritized)

1. **Hash the locally stored unlock code & add auto-lock on background/inactivity** (`app/src/App.jsx`) — prevents someone inspecting `localStorage['calc_pref_v1']` from reading the survivor's PIN in plaintext and closes Safe Space automatically if the tab is left open.
2. **Align the disguise across `index.html`, `PeriodTracker.jsx`, and a PWA manifest + service worker** (`app/index.html`, `app/public/`, `app/vite.config.js`) — removes the mismatch between `<title>Calculator</title>` and the `"Luna"` UI and makes offline reload work cleanly.
3. **Add `Content-Security-Policy` headers & suppress sensitive request/IP logging** (`api/config/settings.py`, `app/index.html`) — hardens against XSS and guarantees no survivor metadata leaks into server logs.
4. **Redact PII before external LLM calls & add `detect_danger()` to `/api/ai/draft/`** (`ai/draft.py`, `ai/ask.py`) — ensures phone numbers/names are stripped before leaving the server and danger words in drafted reports immediately surface `991`/`907`.
5. **Add a GitHub Actions CI workflow & data retention purge command** (`.github/workflows/ci.yml`, `api/reports/`) — enforces `manage.py test`, `npm test`, `oxlint`, and `vite build` on every PR and prevents indefinite retention of survivor reports.
