# Slanchi Backend API — Developer Reference

Everything here is derived from the actual code in `api/`. Fictional data only.
Do not use real survivor information anywhere.

---

## Setup on a fresh clone

### 1. Create and activate a virtual environment

```bash
# bash / zsh
cd api
python3 -m venv .venv
source .venv/bin/activate
```

```fish
# fish shell
cd api
python3 -m venv .venv
source .venv/bin/activate.fish
```

```bat
# Windows
cd api
python -m venv .venv
.venv\Scripts\activate
```

### 2. Install dependencies

```bash
pip install -r requirements.txt
```

### 3. Create api/.env

Copy the template and fill in values:

```bash
cp ../.env.example .env   # from inside api/
```

The file must live at `api/.env`. It is git-ignored. Never commit it.

| Variable | Required | Description |
|---|---|---|
| `DJANGO_SECRET_KEY` | yes | Any long random string for local dev |
| `DEBUG` | yes | `True` for local dev, `False` in production |
| `ALLOWED_HOSTS` | yes | Comma-separated, e.g. `localhost,127.0.0.1` |
| `CORS_ALLOWED_ORIGINS` | yes | Must include the Vite dev server: `http://localhost:5173` |
| `PROVIDER_KEY_CRISIS_CENTER` | yes | Key for the crisis center receiver |
| `PROVIDER_KEY_LEGAL_AID` | yes | Key for the legal aid receiver |
| `PROVIDER_KEY_HELPLINE` | yes | Key for the helpline receiver |
| `PROVIDER_KEY_HEALTH_CLINIC` | yes | Key for the health clinic receiver |
| `HASAB_API_KEY` | no | Leave blank until the AI feature is built |
| `LLM_API_KEY` | no | Leave blank until the AI feature is built |

Minimal working `.env` for local dev:

```
DJANGO_SECRET_KEY=local-dev-secret-not-for-production
DEBUG=True
ALLOWED_HOSTS=localhost,127.0.0.1
CORS_ALLOWED_ORIGINS=http://localhost:5173
PROVIDER_KEY_CRISIS_CENTER=<long-random-string>
PROVIDER_KEY_LEGAL_AID=<long-random-string>
PROVIDER_KEY_HELPLINE=<long-random-string>
PROVIDER_KEY_HEALTH_CLINIC=<long-random-string>
HASAB_API_KEY=
LLM_API_KEY=
```

### 4. Migrate and run

```bash
python manage.py migrate
python manage.py runserver
```

Server listens on `http://localhost:8000`.

### CORS

The frontend Vite dev server runs on `http://localhost:5173`. That origin is
already in `.env.example`. If you change the Vite port, update `CORS_ALLOWED_ORIGINS`
in `api/.env` to match.

---

## General conventions

- Base path: `/api/`
- All request and response bodies are JSON
- Set `Content-Type: application/json` on every request that has a body
- Dates are ISO 8601 UTC strings, e.g. `"2025-06-01T14:32:00Z"`
- Report bodies are **never logged** server-side

---

## Endpoints

### POST /api/reports/

Submit a new report. Returns a case code the survivor can use to check status
later.

**URL:** `http://localhost:8000/api/reports/`
**Method:** `POST`
**Headers:**

| Header | Value |
|---|---|
| `Content-Type` | `application/json` |

No authentication required.

#### Request body

| Field | Type | Required | Default | Allowed values / notes |
|---|---|---|---|---|
| `consent` | boolean | yes | — | Must be `true`. Any other value or omission → 400 |
| `types` | array of strings | yes | — | `physical`, `sexual`, `emotional`, `economic`, `online`, `stalking`, `sextortion`. Min 1 item. |
| `needs` | array of strings | yes | — | `health`, `psychosocial`, `legal`, `safety`. Min 1 item. |
| `receiver` | string | yes | — | `crisis_center`, `legal_aid`, `helpline`, `health_clinic` |
| `anonymous` | boolean | no | `true` | If `true` or omitted, `contact` is never stored |
| `when` | string | no | `null` | Free text, e.g. `"last night"` |
| `where` | string | no | `null` | Free text |
| `details` | string | no | `null` | Free text narrative |
| `contact` | string | no | `null` | Stored only when `anonymous` is explicitly `false` |
| `evidence_ids` | array | no | `[]` | IDs of previously uploaded evidence files (feature not yet built); pass `[]` or omit |

#### Example request

```json
{
  "consent": true,
  "types": ["physical", "economic"],
  "needs": ["legal", "safety"],
  "receiver": "crisis_center",
  "anonymous": true,
  "when": "two days ago",
  "where": null,
  "details": "She needed help accessing legal support.",
  "contact": null,
  "evidence_ids": []
}
```

#### Success response — 201 Created

```json
{
  "case_code": "BE-7KQ-2XP"
}
```

`case_code` format: `BE-` followed by two 3-character segments separated by `-`.
Characters are drawn from `A-Z` and `2-9`, with look-alike characters `0`, `O`,
`1`, `I` excluded. Example: `BE-7KQ-2XP`.

#### Error responses

**400 — consent not true**

```json
{
  "consent": ["consent must be true."]
}
```

**400 — consent missing**

```json
{
  "consent": ["This field is required."]
}
```

**400 — invalid value in `types`**

```json
{
  "types": ["Unknown types: ['torture']. Allowed: ['economic', 'emotional', 'online', 'physical', 'sexual', 'stalking', 'sextortion']"]
}
```

**400 — `types` is empty or not a list**

```json
{
  "types": ["types must be a non-empty list."]
}
```

**400 — invalid value in `needs`**

```json
{
  "needs": ["Unknown needs: ['food']. Allowed: ['health', 'legal', 'psychosocial', 'safety']"]
}
```

**400 — invalid `receiver`**

```json
{
  "receiver": ["Unknown receiver 'unknown_org'. Allowed: ['crisis_center', 'health_clinic', 'helpline', 'legal_aid']"]
}
```

**400 — multiple errors** (DRF returns all failures at once)

```json
{
  "consent": ["This field is required."],
  "types": ["This field is required."]
}
```

### GET /api/reports/{case_code}/status/

Check a report using its case code. No name or authentication is required.
Status checks are limited to 10 requests per minute per IP address.

**Success response — 200 OK**

```json
{
  "case_code": "BE-7KQ-2XP",
  "status": "received",
  "reply": null
}
```

`status` is `received`, `in_review`, or `replied`. `reply` is `null` until a
provider has sent a response. The endpoint never returns report details or
contact information.

**Unknown code — 404 Not Found**

```json
{
  "case_code": "BE-ZZZ-ZZZ",
  "status": null,
  "reply": null
}
```

Unknown codes use the same response shape.

---

### POST /api/ai/ask/

Match a survivor question (Amharic or English) against vetted Q&A cards and detect danger words.
Stateless — saves nothing, never logs question text, and sets `Cache-Control: no-store`.

**URL:** `http://localhost:8000/api/ai/ask/`
**Method:** `POST`

#### Request body

| Field | Type | Required | Default | Allowed values / notes |
|---|---|---|---|---|
| `question` | string | yes | — | Non-blank text, max 1000 characters |
| `lang` | string | no | `"am"` | `"am"` or `"en"` |

#### Response — 200 OK

```json
{
  "matched": true,
  "card_id": "legal-free",
  "answer": "ነፃ የህግ ምክር እና ድጋፍ...",
  "danger": false,
  "hotlines": []
}
```

- When danger words are detected, `danger` is `true` and `hotlines` starts with `991` (Police Emergency) and `907` (Ethiopian Red Cross Ambulance).
- When no vetted card matches, `matched` is `false`, `card_id` and `answer` are `null`, and `hotlines` includes `7711` and `8044` (after emergency hotlines if `danger` is `true`).

---

### GET /api/provider/me/

Returns the receiver name for the supplied key. Use this to show the receiver's
name in the dashboard header.

**Headers:** `X-Provider-Key: <key>`

**Success — 200 OK**
```json
{ "receiver": "crisis_center", "label": "Crisis Center" }
```

`label` values: `Crisis Center`, `Legal Aid`, `Helpline`, `Health Clinic`.

**Wrong or missing key — 403 Forbidden**
```json
{ "detail": "Invalid or missing provider key." }
```

---

### GET /api/provider/reports/

List reports for the key's receiver only, newest first. Sets `Cache-Control: no-store`.

**Headers:** `X-Provider-Key: <key>`

Optional query parameter: `?status=received|in_review|replied`.

Each item:
`case_code`, `types`, `needs`, `when`, `where`, `details`, `region`, `under_18`,
`receiver`, `created_at`, `status`, `reply`, `has_evidence`,
`contact` (`null` when `anonymous` is `true`).

**Wrong or missing key — 403 Forbidden**

---

### PATCH /api/provider/reports/{case_code}/

Update `status` and/or `reply` for a report belonging to the key's receiver.
Sets `Cache-Control: no-store`.

**Headers:** `X-Provider-Key: <key>`, `Content-Type: application/json`

```json
{ "status": "in_review", "reply": "We will contact you shortly." }
```

`status` allowed values: `received`, `in_review`, `replied`.

- Wrong or missing key → 403
- Report belongs to a different receiver → 404
- Unknown case code → 404
- Invalid status value → 400

**Success — 200 OK**: full report object (same fields as list).

---

### Provider keys (.env)

One key per receiver. Set in `api/.env` (never committed). An empty value never
grants access. All provider endpoints are rate-limited to 20 requests/minute per IP.

| Variable | Receiver |
|---|---|
| `PROVIDER_KEY_CRISIS_CENTER` | `crisis_center` |
| `PROVIDER_KEY_LEGAL_AID` | `legal_aid` |
| `PROVIDER_KEY_HELPLINE` | `helpline` |
| `PROVIDER_KEY_HEALTH_CLINIC` | `health_clinic` |

### POST /api/ai/draft/

Extract a structured report draft from `{ "text": "..." }` or multipart `audio` (transcribed via Hasab AI when `HASAB_API_KEY` is configured). Stateless — saves nothing, never logs text or audio, and sets `Cache-Control: no-store`.

#### Response — 200 OK

```json
{
  "transcript": "...",
  "draft": {
    "types": ["physical"],
    "when": "last night",
    "where": null,
    "needs": ["legal"],
    "details": "..."
  },
  "missing": ["where"]
}
```

---

## Differences between this code and api-contract.md

| # | Contract says | Code does |
|---|---|---|
| 1 | `evidence_ids` listed as a field with no type or validation rules | Code accepts a JSON array, defaults to `[]`, stores as-is with no content validation |
| 2 | Exact 400 error bodies not specified | Documented above from actual serializer output |
