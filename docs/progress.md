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

---

## What is not built yet
- `GET /api/reports/{case_code}/status/`
- Provider dashboard (`GET/PATCH /api/provider/reports/`)
- AI endpoints (`POST /api/ai/draft/`, `POST /api/ai/ask/`)
- Directory endpoint (`GET /api/directory/`)
- Frontend (`app/`)
