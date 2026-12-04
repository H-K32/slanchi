# Slanchi

A hidden, survivor-controlled app for women and girls in Ethiopia, built for the
Bruh-Enat Women's Tech Innovation Hackathon 2026 (Track 1: Reporting GBV &
Accessing Support).

On the phone it is a working **calculator**. A code she chooses opens the safe
space: report in her own words (Amharic voice or text, AI-drafted, she edits and
sends), get a case code, check status anonymously, and find services offline.

## Safety rules (non-negotiable)
- The installed app name and icon are **"Calculator"**. "Slanchi" is internal only.
- Fictional data only. No real survivor data anywhere in this repo.
- Nothing is sent without her explicit consent. Anonymous by default.
- The AI never decides she is safe. It only drafts, matches vetted answers, and
  shows hotlines when words suggest danger.
- AI and Hasab keys live on the server only (`.env`, git-ignored).

## Layout
| Folder | Contents |
|---|---|
| `app/` | React (Vite) front end: calculator, Safe Space, provider page |
| `api/` | Django + Django REST Framework backend |
| `ai/` | Prompts, vetted Q&A cards, Hasab and LLM wrappers |
| `data/` | Fictional directory and sample reports |
| `docs/` | API contract, architecture notes |

See `docs/api-contract.md` for the endpoints everyone builds against.

## Run locally
```
# backend
cd api
python -m venv .venv
.venv\Scripts\activate        # Windows
source .venv/bin/activate      # bash/zsh
source .venv/bin/activate.fish # fish
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver

# front end
cd app
npm install
npm run dev
```

Copy `.env.example` to `api/.env` and `app/.env.example` to `app/.env`. The
frontend's `VITE_API_URL` should point to the backend, normally
`http://localhost:8000`.

The calculator unlock is a browser demo: its user-selected code stays only in
page memory and resets on refresh. Exit returns to the calculator screen; it
does not close or conceal the browser.

## Team rules
- One person per area. Small commits. `main` always runs.
- Feature branches for anything risky; merge before 15:00 on sprint day.
- Code freeze 16:15 on Dec 5.
