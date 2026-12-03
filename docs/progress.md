# Progress Log

## Session 1

### Folder restructure
- Flattened nested `slanchi/slanchi/` into the git root `/home/hk/slanchi/`
- Moved: `README.md`, `docs/`, `data/`, `.env.example`, `.gitignore`
- Removed empty `slanchi/` subfolder

### docs/api-contract.md
- Added approved allowed values:
  - `types`: physical, sexual, emotional, economic, online, stalking, sextortion
  - `needs`: health, psychosocial, legal, safety
  - `receiver`: crisis_center, legal_aid, helpline, health_clinic
- Documented `anonymous` defaults to `true` if omitted
- Documented case code format: `BE-[A-Z2-9]{3}-[A-Z2-9]{3}`

### api/ — Django backend bootstrapped
- `requirements.txt`: Django 5.2.1, djangorestframework, django-cors-headers, python-decouple
- Virtual environment at `api/.venv/` (git-ignored)
- `api/.env` copied from `.env.example` (git-ignored)
- Django project: `api/config/` (settings, urls)
- `settings.py` reads all secrets from `.env` via python-decouple; CORS allows `http://localhost:5173`

### Feature 1: POST /api/reports/  ✅
Files added:
- `api/reports/models.py` — `Report` model with all contract fields
- `api/reports/utils.py` — `generate_case_code()` using `secrets` module, no look-alike chars (0/O, 1/I), unique retry loop
- `api/reports/serializers.py` — validates consent, types, needs, receiver; strips contact when anonymous
- `api/reports/views.py` — `ReportCreateView`, no body logging
- `api/reports/urls.py` — routes `POST /api/reports/`
- `api/reports/migrations/0001_initial.py` — initial DB migration

Rules enforced:
- `consent: true` required, else 400
- `anonymous` missing → defaults to `true`, contact not stored
- `anonymous: true` + contact provided → contact stripped before save
- `anonymous: false` → contact stored
- Invalid `types`, `needs`, or `receiver` value → 400

### Tests — 13/13 passing
- consent false → 400
- consent missing → 400
- anonymous omitted → defaults true, contact not stored
- anonymous true + contact → contact not stored
- anonymous false + contact → contact stored
- case code matches `BE-[A-Z2-9]{3}-[A-Z2-9]{3}`
- case code contains no look-alike chars
- invalid type → 400
- invalid need → 400
- invalid receiver → 400
- all valid types accepted
- all valid needs accepted
- all valid receivers accepted

## Session 2

### Folder / docs
- `docs/api-contract.md` — updated: new fields, directory, suggestions, status endpoint, provider PATCH uses `reply` not `message`

### Report model — migration 0002
- Added `region` (choices: addis_ababa, adama, mekelle, other; default other)
- Added `under_18` (boolean, default false)
- Added `reply` (text, null by default; server-managed)
- Changed status choices from `received/reviewed/replied` to `received/in_review/replied`
- `status` and `reply` not exposed in create serializer — client cannot set them

### data/directory.json
- 9 entries: 4 national hotlines (991, 907, 7711, 8044), 3 Addis Ababa OSCs, 1 Adama OSC, 1 Mekelle OSC
- No invented phone numbers, addresses, hours or services

### GET /api/directory/  ✅
- New `directory` app
- Optional `?region=` filter: returns national + that region's entries
- No filter returns all 9

### POST /api/suggestions/  ✅
- New `suggestions` app; stateless, saves nothing
- `Cache-Control: no-store` on every response
- Validates types, needs, region against allowed lists
- Suggestion logic in `suggestions/logic.py`
- Contact order and deduplication exactly as specified
- `suggested_receiver` priority: sexual → health_clinic; in_danger/safety → crisis_center; legal/economic/online/stalking/sextortion → legal_aid; health → health_clinic; psychosocial → helpline; else → crisis_center

### GET /api/reports/{case_code}/status/  ✅
- Returns only `case_code`, `status`, `reply` — no details, no contact
- 404 returns same shape with null values
- Rate-limited: 10/min per IP via `StatusThrottle` (reads rate dynamically so `override_settings` works in tests)

### Tests — 78/78 passing
New test classes in `api/reports/tests_session2.py`:
- `ReportNewFieldsTests` (10 tests): region/under_18 defaults, validation, client cannot set status/reply
- `ReportStatusViewTests` (7 tests): 200, field privacy, 404 shape, status+reply values
- `ReportStatusRateLimitTests` (1 test): 429 after 10 requests
- `DirectoryViewTests` (7 tests): all entries, region filter, field presence
- `SuggestionsValidationTests` (7 tests): empty body, invalid inputs, cache header, nothing saved
- `SuggestionsReceiverTests` (12 tests): every receiver priority rule
- `SuggestionsContactsTests` (20 tests): every contact rule, dedup, messages, region edge cases

---

## What is not built yet
- Provider dashboard (`GET/PATCH /api/provider/reports/`)
- AI endpoints (`POST /api/ai/draft/`, `POST /api/ai/ask/`)
- Frontend (`app/`)

