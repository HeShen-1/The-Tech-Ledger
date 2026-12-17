<div align="center">

# The Tech Ledger

**All the tech that's fit to print.**

A digital broadsheet for software engineering and AI research — it watches GitHub Trending, arXiv and Hugging Face, ranks what is actually moving, and writes the editorial itself.

[![Live Demo](https://img.shields.io/badge/live-the--tech--ledger.vercel.app-black?style=flat-square&logo=vercel&logoColor=white)](https://the-tech-ledger.vercel.app)
[![CI](https://img.shields.io/github/actions/workflow/status/HeShen-1/The-Tech-Ledger/ci.yml?label=ci&style=flat-square&logo=githubactions&logoColor=white)](https://github.com/HeShen-1/The-Tech-Ledger/actions)
[![Next.js](https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=next.js)](https://nextjs.org)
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

- Three public sources in one ranked feed — GitHub Trending, arXiv and Hugging Face
- Source-specific half-lives of 6 h, 168 h and 24 h respectively
- Cross-source deduplication: normalised URLs plus Levenshtein title matching
- Source filtering with medal ranking, plus a live ticker and per-source health desk

**Editorial**

- DeepSeek-generated newspaper editorials — prose, not bullet lists
- Daily, weekly and monthly reports; weeklies and monthlies synthesise from the summaries beneath them
- Calendar archive of every daily snapshot
- Regeneration is throttled: only when the top three signals change *and* six hours have passed

**Daily AI digest**

- One JSON file per published issue
- Every item has its own reading page (`/digest/[date]/[n]`) with the original source link
- RSS feed at [`/feed/digest.xml`](https://the-tech-ledger.vercel.app/feed/digest.xml)
- The publishing script converts Markdown to JSON and opens a PR for validation and merge

**Engineering hygiene**

- The Wire and Markets use hourly KV keys that expire at the next UTC hour. Concurrent cache misses share one in-flight request per feed.
- Stale-cache fallback — a dead source degrades the page, it does not break it
- For pushes to `main` and PRs targeting it, CI runs the checks in `npm run check`, digest validation and Gitleaks as blocking jobs. The `npm audit` job is advisory.

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 App Router, React 19, Node.js 22.x (22.18.0 or newer) |
| Language | TypeScript 5, strict |
| Styling | Tailwind CSS 3.4 + custom CSS tokens |
| Motion | Framer Motion 11 |
| Cache | Upstash Redis via the `@vercel/kv` client |
| Sources | GitHub Trending, arXiv and Hugging Face (no keys required) |
| Search | `/search-index.json` generated at build time |
| Editorials | [DeepSeek](https://api-docs.deepseek.com) (`deepseek-flash`) |
| Icons | [Lucide](https://lucide.dev) |
| Hosting | Vercel |

## Architecture

```
Browser
  └─ Next.js 16 App Router
       ├─ getTrending()  →  KV hit?  ── yes ─→ render
       │                     │ no
       │                     └→ Promise.all(GitHub Trending, arXiv, Hugging Face)
       │                          → dedup → time-decay rank → KV write
       ├─ lib/digest.ts  →  content/digest/*.json  →  /news, /digest/…, RSS
       └─ lib/reports.ts →  KV snapshots + DeepSeek  →  /reports, weekly, monthly
```

The Front Page and Signals in both languages use hourly ISR (3600 seconds). News renders on request and includes the current filters in the language link. Releases stays static and adds `?lab=` to the link after hydration. `proxy.ts` runs on Node.js, rejects invalid Report dates and redirects mirrored pages only when a saved language preference differs.

Publishing triggers a snapshot. `digest-auto-merge.yml` calls `POST /api/reports/snapshot` after merging a digest PR. `report-on-publish.yml` covers direct digest changes on `main` and manual retries. There is no cron.

## Getting started

Use npm and Node.js **22.x, starting at 22.18.0**, to match CI. The tests run TypeScript directly using Node's built-in type stripping. The `engines.node` range also selects Node.js 22.x on Vercel, overriding the project setting.

[Next.js supports ESLint 10](https://nextjs.org/docs/app/guides/upgrading/version-16#next-lint-command). Three plugins bundled with `eslint-config-next` still declare ESLint peers only through v9. The npm overrides apply only to the listed plugin versions under that config. Remove each override when its plugin declares ESLint 10 support and verify with `npm ci --strict-peer-deps` and `npm run lint`.

```bash
git clone https://github.com/HeShen-1/The-Tech-Ledger.git
cd The-Tech-Ledger
npm ci
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

The app can build and render without keys. Public sources may be unavailable on a restricted network. The [optional Node.js proxy setup](docs/RUNBOOK.md#2-local-proxy-development-only) requires 22.21.0 or newer within 22.x. Configure the services you use below.

| Variable | Required | Purpose |
|---|:---:|---|
| `DEEPSEEK_API_KEY` | for editorials | Editorial generation |
| `REFRESH_TOKEN` | for refresh | Guards the manual trending refresh |
| `CRON_SECRET` | for reports | Bearer token for the publish-triggered snapshot |
| `KV_REST_API_URL` / `KV_REST_API_TOKEN` | for KV | Hourly data caches and Report storage |

## Scripts

| Command | Does |
|---|---|
| `npm run dev` | Dev server on :3000 |
| `npm run build` | Production build with a static page for each published Digest Item |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint 10 CLI with Next.js Core Web Vitals rules |
| `npx tsc --noEmit` | Type check |
| `npm test` | Independent Node.js tests, no build required |
| `npm run test:production` | After `npm run build`, check the build output and local production HTTP responses |
| `npm run check` | Type check → lint → unit tests → production build → production regressions |
| `npm run validate:digest` / `npm run validate:releases` | Validate the two datasets separately |

Digest publishing (maintainers):

```bash
bash scripts/publish-digest.sh path/to/digest.md
```

## Project structure

```
app/                  App Router pages and handlers, Chinese and /en editions
proxy.ts              Report parameter checks and language redirects (Node.js)
eslint.config.mjs     ESLint flat config
tests/                Unit suites and post-build production checks
components/           Nav, hero, ticker, signal cards, report calendars, editorial display
lib/
  aggregator.ts       fetch → dedup → rank → cache
  sources.ts          GitHub Trending, arXiv and Hugging Face clients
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
2. Connect Upstash Redis through the [Vercel Marketplace](https://vercel.com/docs/redis). Verify that the project maps the REST URL and token to `KV_REST_API_URL` and `KV_REST_API_TOKEN` for the `@vercel/kv` client.
3. Set `DEEPSEEK_API_KEY` for editorials, `REFRESH_TOKEN` for manual refreshes and `CRON_SECRET` for snapshots.
4. Set the matching `CRON_SECRET` repository secret and optionally the `SITE_URL` repository variable.

Every push to `main` builds and deploys; a digest merge also triggers the snapshot that feeds `/reports`.

## Contributing

- Issues live in [GitHub Issues](https://github.com/HeShen-1/The-Tech-Ledger/issues) (`gh issue create`).
- Read [`AGENTS.md`](AGENTS.md) first — it records the design law, the caching invariants and the two data pipelines that are easy to break.
- Run `npm run check` before opening a PR.
- `content/digest/**` is append-only production data; do not rewrite published issues.

## License

[Apache License 2.0](LICENSE) © 2026 HeShen

## Acknowledgements

Earlier versions used [Firecrawl](https://firecrawl.dev), [Tavily](https://tavily.com), and [Exa](https://exa.ai). Thanks also to [DeepSeek](https://www.deepseek.com) and [Vercel](https://vercel.com).
