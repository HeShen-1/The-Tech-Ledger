<div align="center">

# The Tech Ledger

**All the tech that's fit to print.**

A digital broadsheet for software engineering and AI research — it watches GitHub, Hacker News, arXiv and engineering blogs, ranks what is actually moving, and writes the editorial itself.

[![Live Demo](https://img.shields.io/badge/live-the--tech--ledger.vercel.app-black?style=flat-square&logo=vercel&logoColor=white)](https://the-tech-ledger.vercel.app)
[![CI](https://img.shields.io/github/actions/workflow/status/HeShen-1/The-Tech-Ledger/ci.yml?label=ci&style=flat-square&logo=githubactions&logoColor=white)](https://github.com/HeShen-1/The-Tech-Ledger/actions)
[![Next.js](https://img.shields.io/badge/Next.js-14-black?style=flat-square&logo=next.js)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![License](https://img.shields.io/badge/license-Apache--2.0-D2211D?style=flat-square)](LICENSE)

[Live](https://the-tech-ledger.vercel.app) · [News](https://the-tech-ledger.vercel.app/news) · [Reports](https://the-tech-ledger.vercel.app/reports) · [About](https://the-tech-ledger.vercel.app/about) · [简体中文](README_ZH.md)

</div>

---

## Why this exists

Most "trending" feeds are a wall of links. This one answers a narrower question: **what changed in the last 24 hours that a working engineer should know about?**

Signals are decayed by source-specific half-lives so a 6-hour-old GitHub spike outranks a week-old arXiv paper, duplicates across sources collapse into one entry, and the day's result is read by an LLM editor that writes it as prose — a lead paragraph, source-by-source analysis, and an outlook. Plus a fully automated daily digest of the AI industry, published every morning at 10:00 Asia/Shanghai.

## Table of contents

- [Screenshots](#screenshots)
- [Features](#features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Getting started](#getting-started)
- [Scripts](#scripts)
- [Project structure](#project-structure)
- [Design system](#design-system)
- [Deployment](#deployment)
- [Contributing](#contributing)
- [License](#license)

## Screenshots

| Trending desk | Reports archive | About |
|:---:|:---:|:---:|
| ![Trending](public/screenshot-hero.png) | ![Reports](public/screenshot-reports.png) | ![About](public/screenshot-about.png) |

## Features

**Trending desk**

- Four sources in one ranked feed — GitHub Trending, Hacker News, engineering blogs, arXiv
- Per-source time decay (6 h / 12 h / 48 h / 168 h half-lives) instead of a single global score
- Cross-source deduplication: normalised URLs plus Levenshtein title matching
- Source filtering with medal ranking, plus a live ticker and per-source health desk

**Editorial**

- DeepSeek-generated newspaper editorials — prose, not bullet lists
- Daily, weekly and monthly reports; weeklies and monthlies synthesise from the summaries beneath them
- Calendar archive of every daily snapshot
- Regeneration is throttled: only when the top three signals change *and* six hours have passed

**Daily AI digest**

- 72 published issues and counting, one JSON file per day
- Every item has its own reading page (`/digest/[date]/[n]`) with the original source link
- RSS feed at [`/feed/digest.xml`](https://the-tech-ledger.vercel.app/feed/digest.xml)
- Published by script: markdown → JSON → commit → push → deploy

**Engineering hygiene**

- Daily KV cache with midnight-UTC TTL; in-flight request dedup so cold starts never multiply upstream calls
- Stale-cache fallback — a dead source degrades the page, it does not break it
- CI on every push: `tsc --noEmit`, `next lint`, `next build`, `npm audit`, Gitleaks secret scan

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 14 (App Router, RSC, route handlers) |
| Language | TypeScript 5, strict |
| Styling | Tailwind CSS 3.4 + custom CSS tokens |
| Motion | Framer Motion 11 |
| Cache | Vercel KV (Redis) |
| Scraping | [Firecrawl](https://firecrawl.dev) |
| Search | [Tavily](https://tavily.com) |
| Semantic | [Exa](https://exa.ai) |
| Editorials | [DeepSeek](https://api-docs.deepseek.com) (`deepseek-v4-flash`) |
| Icons | [Lucide](https://lucide.dev) |
| Hosting | Vercel |

## Architecture

```
Browser
  └─ Next.js SSR (App Router)
       ├─ getTrending()  →  KV hit?  ── yes ─→ render
       │                     │ no
       │                     └→ Promise.allSettled(Firecrawl, Tavily, Exa)
       │                          → dedup → time-decay rank → KV write
       ├─ lib/digest.ts  →  content/digest/*.json  →  /news, /digest/…, RSS
       └─ lib/reports.ts →  KV snapshots + DeepSeek  →  /reports, weekly, monthly
```

Snapshot capture is triggered by publishing: when a digest PR merges, `report-on-publish.yml` calls `POST /api/reports/snapshot` with a bearer token. There is no cron — one publish, one report.

## Getting started

**Prerequisites:** Node.js 20+ (CI uses 22) and npm.

```bash
git clone https://github.com/HeShen-1/The-Tech-Ledger.git
cd The-Tech-Ledger
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

The site runs without any keys — you get a rendered page with zero signals rather than an error. Add keys to see real data:

| Variable | Required | Purpose |
|---|:---:|---|
| `FIRECRAWL_API_KEY` | for GitHub | Scrapes GitHub Trending |
| `TAVILY_API_KEY` | for search | Hacker News and blog search |
| `EXA_API_KEY` | for semantic | Semantic discovery |
| `DEEPSEEK_API_KEY` | for editorials | Editorial generation |
| `REFRESH_TOKEN` | for refresh | Guards the manual trending refresh |
| `CRON_SECRET` | for reports | Bearer token for the publish-triggered snapshot |
| `KV_REST_API_URL` / `KV_REST_API_TOKEN` | for caching | Auto-injected by Vercel KV; absent, the app runs uncached |

## Scripts

| Command | Does |
|---|---|
| `npm run dev` | Dev server on :3000 |
| `npm run build` | Production build (601 prerendered pages) |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint via `next lint` |
| `npx tsc --noEmit` | Type check |

Digest publishing (maintainers):

```bash
bash scripts/publish-digest.sh path/to/digest.md
```

## Project structure

```
app/                  Routes: /, /news, /digest, /feed, /reports, /about, /api
components/           Nav, hero, ticker, signal cards, report calendars, editorial display
lib/
  aggregator.ts       fetch → dedup → rank → cache
  sources.ts          Firecrawl / Tavily / Exa clients
  dedup.ts            URL normalisation + title similarity
  ai-summary.ts       DeepSeek editorial generation
  reports.ts          Snapshot capture + weekly/monthly synthesis
  digest.ts           Digest JSON reader
  cache.ts            KV wrappers (all guarded)
content/digest/       Published digest issues, one JSON per day
scripts/              Digest publishing pipeline
docs/                 PRD, architecture, agent docs
.agents/skills/       Project-scoped agent skills
```

## Design system

A deliberate constraint, not a theme: **Newsprint**.

- **Zero border radius**, everywhere, no exceptions
- **No soft shadows** — hover uses a hard offset `4px 4px 0 #111111`
- **Light only.** No dark mode, no gradients, no blur
- **Borders are structure.** Visible grid lines carry the layout
- **Accent red (`#CC0000`) under 1% of surface area** — badges, hover underlines, primary CTAs
- **Type:** Playfair Display (headlines), Lora (body), Inter (UI), JetBrains Mono (data)
- **Motion:** fast and mechanical, `transform`/`opacity` only, honours `prefers-reduced-motion`

Tokens live in `app/globals.css` and `tailwind.config.ts`.

## Deployment

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/HeShen-1/The-Tech-Ledger)

1. Import the repo into Vercel — the Next.js framework preset is detected automatically.
2. Add a KV store (Dashboard → Storage → KV) so `KV_*` variables are injected.
3. Set `FIRECRAWL_API_KEY`, `TAVILY_API_KEY`, `EXA_API_KEY`, `DEEPSEEK_API_KEY` and `REFRESH_TOKEN`.
4. Add repository secrets: `CRON_SECRET` (matching the Vercel env var) and optionally `SITE_URL`.

Every push to `main` builds and deploys; a digest merge also triggers the snapshot that feeds `/reports`.

## Contributing

- Issues live in [GitHub Issues](https://github.com/HeShen-1/The-Tech-Ledger/issues) (`gh issue create`).
- Read [`AGENTS.md`](AGENTS.md) first — it records the design law, the caching invariants and the two data pipelines that are easy to break.
- Before opening a PR: `npx tsc --noEmit && npm run lint && npm run build`.
- `content/digest/**` is append-only production data; do not rewrite published issues.

## License

[Apache License 2.0](LICENSE) © 2026 HeShen

## Acknowledgements

Built on the shoulders of [Firecrawl](https://firecrawl.dev), [Tavily](https://tavily.com), [Exa](https://exa.ai), [DeepSeek](https://www.deepseek.com) and [Vercel](https://vercel.com).
