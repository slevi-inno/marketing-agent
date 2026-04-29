# Promotion engine

Six-module marketing pipeline, refactored from standalone HTML prototypes into a proper Node + React web app.

## Stack

- **Backend**: Node 20+, Express, TypeScript, SQLite (better-sqlite3), Anthropic SDK
- **Frontend**: Vite + React 18 + TypeScript
- **Shared types**: `@marketing-agent/shared` workspace
- **Persistence**: file-backed SQLite at `./data/app.db` (created on first run)

## Modules

| # | Name | What it does |
|---|------|--------------|
| 1 | Campaign config | Define topic, keywords, platforms, intensity, dates |
| 2 | Source crawler | Discover real posts via Reddit / NewsAPI / YouTube; queue/skip |
| 3 | Context reader | AI-extract summary, sentiment, hooks, angles per queued post |
| 4 | Comment generator | AI-draft N comment variants per queued post |
| 5 | Safety + scheduler | Run safety check on drafts; schedule approved comments |
| 6 | Poster + tracker | Post (stubbed) + record engagement snapshots over time |

## Setup

```bash
cp .env.example .env
# fill in ANTHROPIC_API_KEY and any of the search keys you have

npm install
npm run dev
```

This starts:
- Backend on `http://localhost:4000` (REST API at `/api/*`)
- Frontend on `http://localhost:5173` (proxies `/api` to backend)

## Search adapters (free APIs)

The crawler runs whichever adapters have credentials in `.env`. Missing ones are listed as "(no key)" in the UI and skipped.

| Platform | API | Where to get a key |
|----------|-----|--------------------|
| Reddit   | OAuth (script app) | https://www.reddit.com/prefs/apps |
| News     | NewsAPI free tier  | https://newsapi.org |
| YouTube  | YouTube Data API v3 | https://console.cloud.google.com |
| Twitter / LinkedIn / Quora / Facebook | (stubbed) | no free public search APIs — adapter returns `[]` |

To add a stubbed platform later, implement the `SearchAdapter` interface in `server/src/search/types.ts` and register it in `server/src/search/index.ts`.

## Posting (module 6)

Real posting requires per-platform user OAuth (Reddit auth, etc.) which is out of scope for the single-user free-API build. The `POST /api/publish/post/:id` route currently records a fake `external_id` and seeds zero-engagement so you can manually enter snapshots in the UI.

## Project layout

```
.
├── server/   # Express + SQLite backend
├── web/      # Vite + React frontend
├── shared/   # shared TypeScript types
├── legacy/   # original HTML prototype modules + architecture SVG
├── data/     # SQLite db (gitignored)
└── .env      # secrets (gitignored)
```

## Migrating from the legacy prototypes

The standalone HTMLs in `legacy/` are preserved for reference. Each one:
- called Anthropic directly from the browser (insecure — leaks the API key),
- held state only in memory,
- communicated with the next module via copy-paste JSON.

The new app:
- proxies all Anthropic calls server-side (key in `.env`),
- persists campaigns, posts, analyses, comments, safety verdicts, schedule, and engagement in SQLite,
- modules read/write via the shared backend so there's no manual JSON shuffling.
