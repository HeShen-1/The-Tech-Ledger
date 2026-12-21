<div align="center">

# The Tech Ledger

**All the tech that's fit to print.**

A daily technology broadsheet for AI and software engineering — curated AI industry digests, ranked open-source & research signals, global AI markets, a 2022–2026 model release timeline, and publish-triggered reports.

[![Live](https://img.shields.io/badge/live-news.riverkits.com-111111?style=flat-square&logo=cloudflare&logoColor=white)](https://news.riverkits.com)
[![CI](https://img.shields.io/github/actions/workflow/status/HeShen-1/The-Tech-Ledger/ci.yml?label=ci&style=flat-square&logo=githubactions&logoColor=white)](https://github.com/HeShen-1/The-Tech-Ledger/actions)
[![Next.js](https://img.shields.io/badge/Next.js-16-111111?style=flat-square&logo=next.js)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020?style=flat-square&logo=cloudflareworkers&logoColor=white)](https://workers.cloudflare.com)
[![License](https://img.shields.io/badge/license-Apache--2.0-CC0000?style=flat-square)](LICENSE)

[Live](https://news.riverkits.com) · [News](https://news.riverkits.com/news) · [Signals](https://news.riverkits.com/signals) · [Releases](https://news.riverkits.com/releases) · [Reports](https://news.riverkits.com/reports) · [English](https://news.riverkits.com/en) · [简体中文](README_ZH.md)

</div>

---

## Preview

| Front Page & Markets Ticker | Global AI & Tech Markets |
|:---:|:---:|
| ![Front Page](public/screenshots/front-page.webp) | ![Global Markets](public/screenshots/markets.webp) |

| Model Releases Timeline (2022–2026) | Reports & Live Signal Desk |
|:---:|:---:|
| ![Model Releases](public/screenshots/releases.webp) | ![Reports](public/screenshots/reports.webp) |

## Overview

The Tech Ledger brings five daily desks into one digital broadsheet:

- **Front Page (`/`, `/en`)** — Today's curated AI digest issue formatted as a print front page, paired with a crisp global markets ticker, top Wire signals, Markets overview, and an Inside Index.
- **News Archive (`/news`, `/digest/[date]/[n]`)** — Daily AI industry digest issues (two sample issues ship in this open-source skeleton under `content/digest/`, while production loads the full private archive via `DIGEST_CONTENT_REPO`), filterable by date, source, and keyword, with an RSS feed at [`/feed/digest.xml`](https://news.riverkits.com/feed/digest.xml) and build-time `⌘K` search across digests and model releases.
- **The Wire (`/signals`)** — Ranked signals from three zero-key public sources: **GitHub Trending** (6 h half-life), **arXiv** (`cs.AI`/`cs.LG`/`cs.CL`, 168 h half-life), and **Hugging Face** (24 h half-life), with URL/title deduplication, per-source normalization, hourly Workers KV caching, and last-good fallback.
- **Markets (`/signals#markets`, `/api/markets`)** — Seven global tech & benchmark indices (CN: SSE, SZSE, ChiNext, STAR 50; HK: Hang Seng Tech; US: NASDAQ 100, SOXX), twelve global AI core tech equities (US + HK) via Tencent Finance public quotes, and the A-share AI-chain heat list via THS. Cached in Workers KV with session-aware TTL (3 min when CN/HK/US markets are open, 30 min when closed) and lightweight tab-shared client polling.
- **Model Releases (`/releases`, `/en/releases`)** — Hand-curated timeline of 188 major model releases across 25 global and Chinese labs from November 2022 through December 2026, each linked to its official announcement, with an interactive official-icon lab filter rail and sticky year navigation.
- **Reports (`/reports`, `/reports/[date]`, weekly & monthly)** — Publish-triggered daily snapshots and editorials (supporting bot-authored `## 今日总结` in digest issues plus optional DeepSeek synthesis for rollups), calendar archive, and bilingual live signal overview.

## Table of contents

- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Getting started](#getting-started)
- [Scripts](#scripts)
- [Project structure](#project-structure)
- [Design system](#design-system)
- [Deployment](#deployment)
- [Contributing](#contributing)
- [License](#license)

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router, RSC, Turbopack) |
| UI | React 19 · TypeScript 5 (strict) · Tailwind CSS 3.4 · Lucide icons |
| Motion | Framer Motion 11 (transform/opacity only, honors `prefers-reduced-motion`) |
| Runtime & Edge | Cloudflare Workers via `@opennextjs/cloudflare` |
| Cache & State | Cloudflare Workers KV (`LEDGER_KV`) with local in-memory fallback |
| Signal Sources | GitHub Trending (HTML) · arXiv export API (Atom) · Hugging Face models API (JSON) |
| Market Feeds | Tencent Finance (`qt.gtimg.cn`) · THS hot list (`dq.10jqka.com.cn`) |
| Editorials | Digest `## 今日总结` + optional DeepSeek API for rollups |

## Architecture

```
Browser (zh at /, en at /en)
  └─ Cloudflare Workers (@opennextjs/cloudflare + Next.js 16 App Router)
       ├─ getTrending()  → LEDGER_KV (hourly UTC v3) → GitHub + arXiv + Hugging Face
       ├─ getMarkets()   → LEDGER_KV (3m open / 30m closed v2) → Tencent Finance + THS
       ├─ lib/digest.ts  → content/digest/*.json (bundled for Workers) → /, /news, /digest/…, RSS
       ├─ lib/releases.ts→ content/releases/*.json → /releases, /search-index.json
       └─ lib/reports.ts → LEDGER_KV snapshots + digest editorials → /reports, weekly, monthly
```

Reports are triggered on digest publish: merging a new daily issue under `content/digest/` calls `POST /api/reports/snapshot?date=YYYY-MM-DD` with `Authorization: Bearer $CRON_SECRET`.

## Getting started

**Prerequisites:** Node.js 20+ (CI runs Node 22) and npm.

```bash
git clone https://github.com/HeShen-1/The-Tech-Ledger.git
cd The-Tech-Ledger
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). All Wire sources and Market feeds work without API keys. Optional environment variables:

| Variable | Purpose |
|---|---|
| `CRON_SECRET` | Bearer token guarding `POST /api/reports/snapshot` |
| `REFRESH_TOKEN` | Header token (`x-refresh-token`) for manual Wire refresh |
| `DIGEST_CONTENT_REPO` | Optional private GitHub repo (`owner/repo`) supplying `content/digest/*.json` at build time |
| `DIGEST_CONTENT_TOKEN` | GitHub PAT (`Contents: Read`) for fetching `DIGEST_CONTENT_REPO` during builds |
| `DIGEST_CONTENT_REF` | Branch or tag of `DIGEST_CONTENT_REPO` (defaults to `main`) |
| `DEEPSEEK_API_KEY` | Optional LLM synthesis for weekly/monthly rollups |
| `DEEPSEEK_MODEL` | Overrides the default DeepSeek model id (`deepseek-flash`) |

### Separating daily digests into a private content repository

To keep this public repository clean as an open-source template while publishing private daily digests:

1. Create a private repository containing `content/digest/YYYY-MM-DD.json` and `content/topics.json`.
2. In your Cloudflare Workers Builds environment variables, set `DIGEST_CONTENT_REPO=<owner>/<private-repo>` and `DIGEST_CONTENT_TOKEN=<read-only PAT>`.
3. During `prebuild`, `scripts/generate-content-bundles.mjs` fetches the private archive tarball automatically; when unset (local development or open-source forks), builds read local `content/digest/*.json` directly.

## Scripts

| Command | Does |
|---|---|
| `npm run dev` | Local development server on `:3000` |
| `npm run build` | Generate Worker content bundles + production build |
| `npm run cf:build` | Build Cloudflare Worker bundle via OpenNext |
| `npm test` | Run Node built-in test suite (parsers, markets, cache, releases, reports, search, i18n) |
| `npm run validate:digest` | Validate `content/digest/*.json` schema and topics |
| `npm run validate:releases` | Validate `content/releases/*.json` dataset |
| `npm run lint` | Run ESLint across `app/`, `components/`, `lib/`, `proxy.ts` |
| `npx tsc --noEmit` | Strict TypeScript check |

Digest publishing (maintainers):

```bash
bash scripts/publish-digest.sh path/to/digest.md
```

## Project structure

```
app/                  App Router routes: (zh)/, (en)/en/, api/, feed/, search-index.json/
components/           Broadsheet chrome, MarketTicker, MarketsStrip, WireRail, ReleasesTimeline,
                      page skeletons, search overlay, and report views
lib/
  aggregator.ts       Wire fetch → dedup → decay rank → KV cache
  sources.ts          Zero-key GitHub / arXiv / Hugging Face clients
  markets.ts          Global indices, AI equities & A-share heat feed
  markets/            Pure quote parsers + CN/HK/US trading-session TTL helpers
  digest.ts           Digest archive reader
  releases.ts         Curated Model Releases reader & schema validator
  reports.ts          Daily snapshot capture + weekly/monthly rollups
  search.ts           Build-time v2 search index (Digest Items + Model Releases)
  cache.ts / kv.ts    Cloudflare Workers KV wrappers + local memory fallback
  i18n.ts / chrome.ts / page-copy.ts   Bilingual routing and dictionaries
content/
  digest/             Append-only daily AI digest JSON issues
  releases/           Curated Model Releases dataset (2022–2026)
  markets.json        Index/stock watchlists, concept allow-list, bilingual legal copy
  topics.json         Controlled digest topic vocabulary
public/lab-icons/     Official SVG marks for tracked AI labs
tests/                Unit tests and checked-in upstream fixtures
docs/                 PRD, architecture, runbook, ADRs, dataset contracts
```

## Design system

Newsprint broadsheet rules (tokens in `app/globals.css` and `tailwind.config.ts`):

- **Zero border radius** across all elements
- **Hard offset shadows** (`4px 4px 0 #111111`) on interactive card hover
- **Light paper palette** (`#F9F9F7` paper, `#111111` ink, `#E5E5E0` dividers, `#CC0000` rationed editorial red)
- **Typography:** Playfair Display + Noto Serif SC (headlines), Lora + Noto Sans SC (body), Inter (UI), JetBrains Mono `tabular-nums` (data/labels)
- **Accessible motion:** `transform`/`opacity` transitions honoring `prefers-reduced-motion`, `>= 44px` touch targets, route-matched loading skeletons

## Deployment

Production runs on **Cloudflare Workers** (`wrangler.jsonc`, `open-next.config.ts`) with custom domain `news.riverkits.com` and the `LEDGER_KV` Workers KV binding.

1. Connect the repository to Cloudflare Workers Builds (`npm run cf:build` / `npx wrangler deploy`).
2. Bind `LEDGER_KV` (auto-provisioned via `wrangler.jsonc`) and configure secrets (`CRON_SECRET`, `REFRESH_TOKEN`, optional `DEEPSEEK_API_KEY`).
3. Set GitHub Actions secrets `CRON_SECRET` and optional `SITE_URL` (`https://news.riverkits.com`) for publish-triggered report snapshots.

Pushes to `main` run CI (`tsc`, `eslint`, `npm test`, `next build`, digest validation, `npm audit`, Gitleaks) and deploy automatically.

## Contributing

- Read [`AGENTS.md`](AGENTS.md) for architecture invariants, caching rules, and design constraints.
- Before opening a PR, pass the verification gate:
  `npx tsc --noEmit && npm run lint && npm run build && npm test`
- Published issues in `content/digest/**` are append-only history.

## License

[Apache License 2.0](LICENSE) © 2026 HeShen
