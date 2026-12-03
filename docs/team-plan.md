# Slanchi: team plan

## How we work
For each feature: backend, then frontend, then try it together in the browser, then merge into `main`.
We swap roles every feature.
After the backend tests pass, the backend person's AI agent updates `docs/api.md` from the actual code.
The frontend person pulls and builds from that file.

## Who does what
| # | Feature | Backend | Frontend | Done |
|---|---|---|---|---|
| 1 | Send a report | Me | Her | Backend done (13/13 tests) |
| 2 | Check status | Her | Me | [ ] |
| 3 | Provider dashboard | Me | Her | [ ] |
| 4 | Calculator, unlock, Exit | none | Together | [ ] |
| 5 | Directory and hotlines | Her | Me | [ ] |
| 6 | AI report draft | Me | Her | [ ] |
| 7 | Ask in Amharic (if time) | Her | Me | [ ] |

Features 1 to 4 are today's target.

## A feature is done when
- [ ] Backend tests pass
- [ ] `docs/api.md` is updated, committed and pushed
- [ ] The screen works against the real backend in the browser
- [ ] The error case shows a clear message and keeps what was typed
- [ ] Merged into `main`, and we both pulled it

## Rules
- Fictional data only.
- `.env` and keys are never committed.
- Report contents are never logged or kept in browser storage or the URL.
- Hotline numbers are verified before the demo.
