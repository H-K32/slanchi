# Slanchi API contract (v0)

Base path `/api`. JSON in and out. Build front end and back end against this,
change it only by agreement.

## Reports
**POST `/api/reports/`**
```json
{
  "types": ["physical","sexual"],
  "when": "last night",
  "where": null,
  "needs": ["legal"],
  "details": "free text, optional",
  "anonymous": true,
  "contact": null,
  "receiver": "crisis_center",
  "consent": true,
  "evidence_ids": []
}
```

Allowed values:
- `types`: `physical`, `sexual`, `emotional`, `economic`, `online`, `stalking`, `sextortion`
- `needs`: `health`, `psychosocial`, `legal`, `safety`
- `receiver`: `crisis_center`, `legal_aid`, `helpline`, `health_clinic`
- `anonymous` defaults to `true` if omitted; `contact` is stored only if `anonymous` is `false`.
- `consent` must be `true`, otherwise 400.
- 201 → `{ "case_code": "BE-7KQ-2XP" }` (format: `BE-[A-Z2-9]{3}-[A-Z2-9]{3}`, no look-alike chars)
- 201 → `{ "case_code": "BE-7KQ-2XP" }`

**GET `/api/reports/{case_code}/status/`**
→ `{ "status": "received|reviewed|replied", "updated_at": "...", "message": null }`
- Unknown code → 404 (same response shape for every miss).

## Provider (demo only)
Header `X-Provider-Key: <PROVIDER_DEMO_KEY>` on every call.

**GET `/api/provider/reports/`** → list of
`{ case_code, types, needs, created_at, status, has_evidence, contact }`
(`contact` is null when the report is anonymous).

**PATCH `/api/provider/reports/{case_code}/`**
`{ "status": "reviewed", "message": "optional reply for the survivor" }`

## AI (server calls Hasab and the language model)
**POST `/api/ai/draft/`**  body `{ "text": "..." }` or multipart `audio`
→ `{ "transcript": "...", "draft": { "types": [], "when": null, "where": null, "needs": [], "details": null }, "missing": ["where","needs"] }`
- Never invent facts. Unknown fields are `null` and listed in `missing`.
- The survivor always reviews and edits the draft before sending.

**POST `/api/ai/ask/`**  `{ "question": "...", "lang": "am" }`
→ `{ "matched": true, "card_id": "legal-free", "answer": "...", "danger": false, "hotlines": [] }`
- Answers come only from vetted cards. No match → `matched: false` plus hotlines.
- Danger words → `danger: true` plus hotlines, shown first.

## Directory
**GET `/api/directory/`** → `[ { id, name, needs, hours, cost, female_staff, address, last_checked } ]`
(fictional data; the front end caches it for offline use)

## Logging
Never log request bodies for reports or AI calls.
