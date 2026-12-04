# Slanchi API contract (v0)

Base path `/api`. JSON in and out. Build front end and back end against this,
change it only by agreement.

## Reports

**POST `/api/reports/`**
```json
{
  "types": ["physical", "sexual"],
  "when": "last night",
  "where": null,
  "needs": ["legal"],
  "details": "free text, optional",
  "anonymous": true,
  "contact": null,
  "receiver": "crisis_center",
  "consent": true,
  "evidence_ids": [],
  "region": "addis_ababa",
  "under_18": false
}
```

Allowed values:
- `types`: `physical`, `sexual`, `emotional`, `economic`, `online`, `stalking`, `sextortion`
- `needs`: `health`, `psychosocial`, `legal`, `safety`
- `receiver`: `crisis_center`, `legal_aid`, `helpline`, `health_clinic`
- `region`: `addis_ababa`, `adama`, `mekelle`, `other` — optional, defaults to `other`
- `under_18`: boolean, optional, defaults to `false`
- `anonymous` defaults to `true` if omitted; `contact` is stored only if `anonymous` is `false`.
- `consent` must be `true`, otherwise 400.
- `status` and `reply` are server-managed; the client cannot set them.
- 201 → `{ "case_code": "BE-7KQ-2XP" }` (format: `BE-[A-Z2-9]{3}-[A-Z2-9]{3}`, no look-alike chars 0/O/1/I)

**GET `/api/reports/{case_code}/status/`**
→ `{ "case_code": "BE-7KQ-2XP", "status": "received|in_review|replied", "reply": null }`
- Unknown code → 404 with same shape: `{ "case_code": "...", "status": null, "reply": null }`
- Rate-limited: 10 requests per minute per IP.
- Never returns report details or contact information.

## Directory

**GET `/api/directory/`**
→ array of entries, each:
```json
{
  "id": "hotline-ewla",
  "name": "Ethiopian Women Lawyers Association",
  "kind": "hotline",
  "region": "national",
  "phone": "7711",
  "checked_online": "2026-12-03",
  "verified_by_call": false
}
```
- `kind`: `hotline` or `one_stop_centre`
- `region`: `national`, `addis_ababa`, `adama`, or `mekelle`
- `phone`: string or `null`

Optional filter: `?region=addis_ababa` — returns all `national` entries plus entries for that region.
No filter returns all 9 entries.

## Suggestions

**POST `/api/suggestions/`**

All fields optional. Saves nothing. Response header: `Cache-Control: no-store`.

```json
{
  "types": ["sexual"],
  "needs": ["legal"],
  "region": "addis_ababa",
  "under_18": false,
  "in_danger": false,
  "within_72h": false
}
```

Allowed values: same `types`, `needs`, `region` as reports. `in_danger` and `within_72h` are booleans.

Response:
```json
{
  "suggested_receiver": "health_clinic",
  "messages": [
    "Some medicines work best within 72 hours. Please seek health care as soon as possible."
  ],
  "contacts": [
    {
      "id": "osc-gandhi",
      "name": "Gandhi Memorial Hospital",
      "kind": "one_stop_centre",
      "region": "addis_ababa",
      "phone": null,
      "checked_online": "2026-12-03",
      "verified_by_call": false,
      "reason": "One Stop Centre — medical and support services"
    }
  ]
}
```

`suggested_receiver` priority (first match wins):
- `sexual` → `health_clinic`
- `in_danger` or `needs safety` → `crisis_center`
- `needs legal` or `types` includes `economic`/`online`/`stalking`/`sextortion` → `legal_aid`
- `needs health` → `health_clinic`
- `needs psychosocial` → `helpline`
- else → `crisis_center`

Contact order (no duplicates):
1. `in_danger` → 991, 907
2. `types sexual` → centre, 8044; if `within_72h` add 72-hour message
3. `needs health` → centre, 8044
4. `needs safety` → 991, centre
5. `needs legal` or `types` economic/online/stalking/sextortion → 7711
6. `needs psychosocial` → 8044, centre
7. Nothing matched → 7711, 8044
8. `under_18` → 991, plus child-protection message

"Centre" means One Stop Centres in the given region. If the region has none,
no other city's centre is shown; a message is added to call a hotline and ask
for the nearest one.

## Provider (demo only) — not yet built

Header `X-Provider-Key: <PROVIDER_DEMO_KEY>` on every call.

**GET `/api/provider/reports/`** → list of
`{ case_code, types, needs, created_at, status, has_evidence, contact }`
(`contact` is null when the report is anonymous).

**PATCH `/api/provider/reports/{case_code}/`**
`{ "status": "in_review", "reply": "optional reply for the survivor" }`

## AI (server calls Hasab and the language model) — not yet built

**POST `/api/ai/draft/`**  body `{ "text": "..." }` or multipart `audio`
→ `{ "transcript": "...", "draft": { "types": [], "when": null, "where": null, "needs": [], "details": null }, "missing": ["where","needs"] }`
- Never invent facts. Unknown fields are `null` and listed in `missing`.
- The survivor always reviews and edits the draft before sending.

**POST `/api/ai/ask/`**  `{ "question": "...", "lang": "am" }`
→ `{ "matched": true, "card_id": "legal-free", "answer": "...", "danger": false, "hotlines": [] }`
- Answers come only from vetted cards. No match → `matched: false` plus hotlines.
- Danger words → `danger: true` plus hotlines, shown first.

## Logging
Never log request bodies for reports or AI calls.
