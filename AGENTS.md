# AGENTS.md

Agent-facing contract for **The Tech Ledger** — a daily technology ledger styled as a digital broadsheet: one broadsheet **Front Page** built from the day's **Digest Issue**, **The Wire** of ranked **Signals**, **Markets** context, a curated **Model Releases** archive, and one editorial **Report** per **Publish**.

- **Live:** https://news.riverkits.com
- **Stack:** Next.js 16 (App Router) · React 19 · TypeScript 5 (strict) · Tailwind CSS 3.4 · Framer Motion 11 · Cloudflare Workers (@opennextjs/cloudflare) · Workers KV (LEDGER_KV)
- **Deploy target:** Cloudflare Workers (Workers Builds on main, custom domain news.riverkits.com)

Read this file before changing code. It records only what you cannot infer from the source: design law, caching invariants, the two data pipelines, and the bilingual mirror.

## Quick start

```bash
npm install
cp .env.example .env.local   # fill in keys; the site still renders without them (zero signals)
npm run dev                  # http://localhost:3000

npm run build                # production build: all Digest Item SSG pages + static chrome
npm run lint                 # eslint app components lib proxy.ts
npm test                     # parser / market / wire / release / search / i18n tests
npm run validate:digest      # validate content/digest/*.json schema & topics
npm run validate:releases    # validate content/releases/*.json dataset
npx tsc --noEmit             # type check — must pass before you call work done
```

Local development needs an outbound proxy for huggingface.co and Google-hosted feeds (see `docs/RUNBOOK.md`); production does not.

## Routes

| Route | Rendering | Purpose |
|---|---|---|
| `/` | Static, hourly revalidate | Front Page: masthead, today's Digest Issue (or the latest with a notice), The Wire, Markets, Inside Index |
| `/en` | Static, hourly revalidate | English Front Page |
| `/news` | Dynamic (URL is the state) | Digest archive opening on today's issue; date / Source / keyword via `?date`, `?source`, `?q` |
| `/en/news` | Dynamic | English archive chrome; Digest Item content stays Chinese |
| `/digest/[date]/[n]` | SSG (`dynamicParams = false`) | One Digest Item; Chinese only, unknown paths 404 |
| `/signals` | Static, hourly revalidate | The complete Wire, grouped by Source, with the Markets table |
| `/en/signals` | Static, hourly revalidate | English Signals |
| `/releases` | Static | Model Releases timeline, year anchors, `?lab=<id>` filter |
| `/en/releases` | Static | English Releases |
| `/reports` | Dynamic per request | Report calendar plus today's live panel; reads KV and the Wire, so it renders on demand (`dynamic = "force-dynamic"`, `fetchCache = "force-no-store"`) |
| `/en/reports` | Dynamic per request | English reports chrome, same component |
| `/reports/[date]` | Dynamic | One day's Snapshot Report (Chinese only) |
| `/reports/weekly/[week]`, `/reports/monthly/[month]` | Dynamic | Weekly / monthly rollup Reports |
| `/about`, `/api` (+ `/en/about`, `/en/api`) | Static | Prose pages |
| `/feed/digest.xml` | Static route handler | RSS for the Digest |
| `/search-index.json` | Static route handler | Build-time search index (`version: 2`) over Digest Items + Model Releases |
| `/api/trending` | Route handler | Aggregated Wire (`TrendingResponse`) |
| `/api/sources` | Route handler | Per-Source health |
| `/api/markets` | Route handler | Markets feed (`attribution`/`disclaimer` are `{ zh, en }`) |
| `/api/reports/snapshot` | Route handler | Publish-triggered snapshot; requires `CRON_SECRET` |
| `/api/reports/dates` | Route handler | Dates that have snapshots |
| `/api/reports/[date]` | Route handler | One snapshot + editorial |
| `/status`, `/search` | 301 | Retired destinations; redirect to `/` and `/news` (query string carried) |

Seven chrome-heavy routes are mirrored under `/en`: front page, news, signals, releases, reports index, about, api. Detail pages (Digest Item, Report) have no English counterpart, so the language toggle renders nothing there.

## Architecture

### Signals pipeline (The Wire)

```
Static page (hourly ISR) → getTrending() (lib/aggregator)
  → KV hit on trending:hourly:v3:<UTC hour>? → yes → render
  → no → coldPath() in-flight dedup → fetchAllSources() (lib/sources)
    → Promise.all over three zero-key endpoints:
        GitHub Trending (HTML) · arXiv export API (Atom) · Hugging Face models API (JSON)
    → dedup (URL norm + Levenshtein title) → per-Source 0–1 normalise
    → half-life time decay → rank → top 30 → KV write → render
```

The seven invariants that keep this cheap and honest — do not break them:

1. **Hourly cache key** `trending:hourly:v3:YYYY-MM-DDTHH`, TTL = seconds until the next UTC hour (floored at 60s for Cloudflare Workers KV's minimum TTL). Markets use `markets:hourly:v1:YYYY-MM-DDTHH`. Manual refresh via the `x-refresh-token` header (`?refresh=` still accepted).
2. **In-flight dedup**: concurrent cold-cache requests share one upstream fetch and one build.
3. **Never cache an empty or failed result.** When every Source fails, return the non-expiring `trending:last:v3` payload with `stale: true`; an unhealthy Markets fetch is never cached. A bad hour must not freeze the site.
4. **Per-Source normalisation**: each Source is ranked 0–1 within itself before cross-Source comparison, then multiplied by its half-life decay.
5. **`kvAvailable()` guard**: one shared check for the Cloudflare Workers `LEDGER_KV` binding (with an in-memory fallback when absent); every KV call is guarded.
6. **UTC everywhere**: hour keys, TTLs and report dates use UTC, never server-local time.
7. **KV reads bypass the Data Cache.** Cloudflare Workers KV (`LEDGER_KV`) and Next's Data Cache can otherwise retain stale reads across deployments, so every route or page that reads KV sets `fetchCache = "force-no-store"`.

Per-Source half-life used by the decay function (`score × exp(-ageHours / halfLife)`):

| Source | Endpoint | Half-life |
|---|---|---|
| GitHub Trending | `github.com/trending?since=daily` (HTML) | 6 h |
| arXiv | `export.arxiv.org/api/query` (Atom) | 168 h |
| Hugging Face | `huggingface.co/api/models?sort=trendingScore` | 24 h |

Sources: `github`, `arxiv`, `huggingface` (`lib/sources/definitions.ts`). Each has a pure parser in `lib/sources/parsers.ts` with a checked-in fixture under `tests/fixtures/`; a parser change that breaks upstream shape must fail `npm test`. Firecrawl, Tavily and Exa are no longer called by any code path — their keys stay provisioned as reserved (see `.env.example`).

The Front Page does not show the raw top 30: `selectEditionSignals()` interleaves each Source's own order so research is not crowded out, then re-sorts by `rankScore`. `/signals` shows the unedited, globally ranked Wire.

### Markets

`lib/markets.ts` reads two unofficial public endpoints — the THS hot list and Eastmoney index quotes — filters hot names through the concept allow-list in `content/markets.json`, and publishes factual fields only (name, code, change, heat, concept tags). Vendor commentary is never read or republished. Attribution and the "not investment advice" disclaimer ship as `{ zh, en }` objects. A failed feed hides the strip/ticker and marks the feed unhealthy; it never renders a fabricated row.

### Digest pipeline (AI news)

`content/digest/YYYY-MM-DD.json` is the source of truth, one file per issue:

```json
{ "date": "YYYY-MM-DD", "items": [{ "n": 1, "title": "", "date": "", "summary": "", "sourceName": "", "sourceUrl": "", "topics": [""] }] }
```

- Read by `lib/digest.ts` (`getDigest`, `getDigestDates`, `getAllDigests`, `getDigestItem`), consumed by `/news`, `/digest/[date]/[n]`, `/feed/digest.xml`, the Front Page, and the editorial report generator.
- Published by `scripts/publish-digest.sh` → `scripts/md2digest.py` (markdown → JSON → commit → push). The automation commits as `ai-news-agent` with message `news: digest YYYY-MM-DD` at ~10:00 Asia/Shanghai. Never hand-edit an already-published issue.
- Validated by `scripts/validate-digests.mjs` against `docs/digest-contract.md` (filename/date agreement, contiguous `n`, required fields, absolute URLs, canonical formatting, known Topics from `content/topics.json`, append-only history).
- `scripts/generate-content-bundles.mjs` generates `lib/generated/` bundles so the Cloudflare Worker runtime can read `content/digest/**` and `content/releases/**` without filesystem access (alongside `outputFileTracingIncludes` in `next.config.mjs`).

### Model Releases

`content/releases/<year>.json` is a hand-curated dataset of **Model Releases** (`2022-11` → present). Entries are validated at load time by `lib/releases/schema.ts`; a malformed entry fails the build. `lib/releases.ts` merges the year files newest-first; `/releases` renders a timeline with year anchors (`#year-<YYYY>`) and `?lab=` chips. Each entry's `slug` is its permanent anchor id — never rename a published slug, and never point an entry at a search page, aggregator, Wikipedia, Hugging Face model card or GitHub repo instead of the lab's own announcement. The curation contract is `docs/releases.md`.

### Reports pipeline

A **Report** is created by the **Publish** of that day's digest, not by a platform cron (ADR-0001). Editorials are generated by DeepSeek (`deepseek-flash`, overridable with `DEEPSEEK_MODEL`): daily reports summarise signals directly; weekly/monthly reports use summary-of-summaries. Regeneration is throttled — top-3 signals must change *and* a 6-hour cooldown must elapse.

### Search

`lib/search.ts` builds the index at build time from the same commit that renders the pages (ADR-0002, amended for Model Releases): every Digest Item plus every Model Release. It is served by `/search-index.json` with `SEARCH_INDEX_VERSION` (currently 2) and a build-time byte guard (`MAX_INDEX_BYTES`, 1 MB) — if the index grows past budget, the build fails rather than shipping a slow overlay. The client fetches it lazily with `?v=<version>` on first ⌘K open. Results are grouped: Digest Items link to `/digest/<date>/<n>`, Model Releases to `/releases#<slug>` (`/en/releases#<slug>`). The `/news` inline search stays Digest-only.

### Bilingual chrome

Chinese is the default edition at the unprefixed URLs; English is additive under `/en` for the seven mirrored routes. `lib/i18n.ts` owns the mapping (`MIRRORED_BASES`, `counterpartHref`, `preferenceTarget`), `lib/chrome.ts` owns nav/footer/search copy, `lib/page-copy.ts` owns page copy, and `lib/hreflang.ts` emits `zh-CN` / `en` / `x-default` alternates plus a self-canonical. `proxy.ts` validates Report date/week/month parameters before render (so invalid paths are real 404s) and redirects a mirrored route only when the `ledger-lang` cookie says so — there is no first-visit browser-language redirect. Content (Digest Items, market rows, Reports, each Release's other-language note) is **not** translated; chrome and metadata are. The Reports, About and API prose bodies stay English on both editions by design; only their chrome and metadata are localized.

## Repository map

```
app/                 App Router routes (pages + route handlers above)
  (zh)/              Chinese edition, unprefixed URLs
  (en)/en/           English mirror of the seven chrome-heavy routes
  api/               JSON route handlers
  feed/              RSS route handler
  search-index.json/ Static search index route handler
  globals.css        Design tokens, textures, and utility classes — the styling source of truth
components/          Presentational components (nav, masthead, wire-rail, markets-*, releases-timeline,
                     signals-tabs, search-overlay, news-*, report-*, ai-report…)
lib/
  aggregator.ts      getTrending / refreshTrending — fetch → dedup → rank → cache
  sources.ts         The three zero-key Source clients + source health
  sources/definitions.ts Source keys, names, hosts, half-lives and render order (pure)
  sources/parsers.ts Pure GitHub/arXiv/Hugging Face parsers (fixture-tested)
  markets.ts         THS + Eastmoney feed, allow-list filter, hourly cache
  markets/parsers.ts Pure market parsers (fixture-tested)
  http.ts            Shared upstream User-Agent, timeout and fetch helpers
  single-flight.ts   One cold-path build per feed, shared by concurrent requests
  cache.ts           Cloudflare Workers KV (LEDGER_KV) wrappers, all kvAvailable-guarded
  dedup.ts           URL normalisation + title similarity
  wire.ts            Front-page Signal interleaving
  ai-summary.ts      DeepSeek editorial generation
  reports.ts         Snapshot capture, weekly/monthly synthesis
  digest.ts          Digest JSON reader
  releases.ts        Model Releases reader
  releases/schema.ts Model Releases schema, validation and filter helpers
  search.ts          Build-time search index (Digest Items + Model Releases)
  search-query.ts    Shared scoring, grouping and result hrefs
  search-types.ts    Client-safe index types + version
  i18n.ts            Locale mapping, toggle/cookie helpers
  hreflang.ts        Alternates + canonical for a mirrored pair
  chrome.ts          Nav/footer/search copy dictionaries
  page-copy.ts       Page-level copy dictionaries
  news.ts            /news pure logic (filters, issue maths, result grouping)
  types.ts           Shared interfaces
  startup.ts         Startup validation for placeholder keys
scripts/             Digest publishing, dataset validation (validate-digests, validate-releases), and Worker content bundles (generate-content-bundles)
content/digest/      Published digest issues (append-only)
content/releases/    Curated Model Releases dataset, one file per year
content/markets.json Concept allow-list + bilingual Markets legal copy
content/topics.json  Controlled Topic vocabulary
tests/               Node built-in test runner suites + upstream fixtures
docs/                PRD, architecture, runbook, dataset contracts
docs/agents/         Issue tracker + domain-doc conventions for engineering skills
docs/adr/            Decision records — read before changing architecture
GLOSSARY.md          Domain vocabulary — use these terms
.agents/skills/      Vendored agent skills (see Skills below)
proxy.ts             Report-path 404s + remembered-locale redirects
```

## Conventions

- TypeScript strict; `import type` for type-only imports; no `any`.
- Components: PascalCase file, default export. Lib utilities: camelCase file, named exports.
- No `console.log` in production paths — `console.error` only.
- `process.env` reads only in server code. KV-reading route handlers export `runtime = "nodejs"`, `dynamic = "force-dynamic"` and `fetchCache = "force-no-store"`; build-time artefact handlers (`/search-index.json`, `/feed/digest.xml`) export `runtime = "nodejs"` + `dynamic = "force-static"`.
- Relative imports inside `lib/` carry the `.ts` extension (`allowImportingTsExtensions`): Node's test runner loads those modules directly, and a bare specifier would not resolve there.
- Data flows one way: SSR props → components. The single exception is the nav's city label (`ipapi.co`), which must stay non-essential; do not add data fetching to components. Client state is limited to `useScroll`/`useInView`, menus, tabs, filters and the search overlay.
- Only animate `transform`/`opacity`; respect `prefers-reduced-motion`.
- Pure modules stay pure: `search-types.ts`, `search-query.ts`, `releases/schema.ts`, `i18n.ts`, `news.ts` and `sources/definitions.ts` may be imported by client components — no `node:*`, no `fs`, no KV.
- New UI copy goes into `lib/chrome.ts` or `lib/page-copy.ts` for both locales; a new mirrored route needs an `/en` counterpart, `bilingualAlternates`, and the toggle mapping test updated.
- A new numeric formatter that carries a unit (e.g. heat `万/亿`) takes the `Locale` and returns English units on `/en`.

## Design system — non-negotiable

Newsprint editorial. Authority over polish: sharp geometry, visible grid, zero decoration.

Tokens — `#F9F9F7` paper, `#111111` ink, `#E5E5E0` divider, `#CC0000` editorial red. Playfair Display headlines, Lora body, Inter UI, JetBrains Mono data/labels.

1. **Zero border radius.** Every element, no exceptions.
2. **No soft shadows.** Hover uses a hard offset: `box-shadow: 4px 4px 0 0 #111111` with `translate(-2px, -2px)`.
3. **No dark mode, no gradients, no blur.** Light only.
4. **Borders are structure.** `border border-[#111111]` is the primary layout device; celebrate it.
5. **Accent red is rationed** — breaking-news badges, hover underlines, primary CTAs. Under 1% of surface area, never as text on black.
6. **Uppercase for** navigation, labels, metadata, badges; sentence case for headlines and body.

`app/globals.css` and `tailwind.config.ts` hold the authoritative values — read them instead of re-deriving tokens here. Touch targets ≥ 44×44 px, focus rings always visible.

## Verification before you finish

The gate is:

```bash
npx tsc --noEmit && npm run lint && npm run build && npm test
```

`npm test` runs the Node built-in test runner over `tests/**/*.test.mjs`: upstream parsers against checked-in fixtures, market filtering, Wire interleaving, the Releases dataset and schema failure paths, the search index (shape, size budget, anchors, grouping), and the bilingual toggle/hreflang mapping. `npm run validate:digest` and `npm run validate:releases` validate the content datasets and print summaries; CI runs the digest validator on every PR.

CI (`.github/workflows/ci.yml`) runs node 22: type check, lint, `npm test`, build, digest validation, a non-blocking `npm audit`, and a Gitleaks secret scan. A push to `main` deploys production.

## Development workflow & multi-agent orchestration

Adapted for **The Tech Ledger** so the main session stays lean and high-leverage while mechanical gates catch regressions.

### 1. Coordinator discipline & task tiers

- **Pure orchestration for multi-file work**: for T1/T2 changes, the coordinator reads control docs (`AGENTS.md`, `CHANGELOG.md`, `docs/adr/`, `git log -5 --oneline`), locks shared copy/type contracts first, and delegates implementation, tests, and browser visual audits to subagents or Orca workers.
- **Clarify once, isolate cleanly**: resolve UX or data-contract ambiguity with one focused question before dispatching; split parallel workers with **zero file overlap**.
- **Read-only research stays local**: use built-in `research` subagents for codebase surveys and read-only audits; use `scripts/dispatch-worker.mjs` (Orca orchestration) for code-editing lanes, isolated child worktrees, and cross-model reviews.

| Tier | Trigger | Execution & Gate |
|---|---|---|
| **T0 · Control / micro-fix** | Doc updates, or single-file ≤ 30-line unambiguous fix | Direct or `lite` worker → `npx tsc --noEmit && npm run lint && npm test` |
| **T1 · Single-lane UI or data fix** | Local UI polish or isolated parser/copy change without contract shifts | Current worktree (`--worktree current`), no separate review → full verification gate + screenshot check for UI |
| **T2 · Multi-lane / cross-cutting** | Shared contracts (`lib/types.ts`, `lib/page-copy.ts`, `lib/chrome.ts`), caching/pipeline changes, or multi-page refactors | Freeze contract baseline commit on `main` → parallel `--worktree new-child` lanes (zero file overlap) → merge & clean worktrees → 1 cross-model `milestone` review → full verification gate + local preview confirmation |

### 2. Six-model heterogeneous dispatch (enforced by `scripts/dispatch-worker.mjs`)

- **Codex / GPT (`--agent codex`, efforts `medium | high | xhigh`)**:
  - `gpt-6.2-sol`: default `--backend-tier fast` (routine `lib/` / API / test fixes), `--frontend-tier logic` (complex state/routing), and routine cross-model review.
  - `gpt-6.3-astra`: `--backend-tier flagship` (caching invariants, parsers, search index, security, middleware, deep review).
  - `gpt-6.2-astra`: high-tier alternate.
- **Gemini (`--agent antigravity`, efforts `medium | high`)**:
  - `gemini-4-neon`: `--frontend-tier flagship` (editorial typography, visual redesign, global chrome) and primary `milestone` / `backend-critical` review.
  - `gemini-4-hydrogen`: `--frontend-tier fast` (page rollouts, component polish, bilingual alignment).
  - `gemini-4-carbon`: `--frontend-tier lite` (small copy/test edits) and `--review-mode incremental` round-2+ fast re-review (`medium` only).
- **Cross-model review**: review `flagship` frontend lanes with `--agent codex`, and backend/pipeline lanes with `--agent antigravity` (`gemini-4-neon`). Round 2+ uses `--review-mode incremental --base-commit <ref>` (`gemini-4-carbon medium`); 0 P0/P1 findings passes immediately.
- **Scope cap**: cap each frontend worker at ≤ 12 target files (`--allow-large-scope "<reason>"` for explicit repo-wide sweeps).

### 3. Delivery, cleanup & preview gate

- **Merge & cleanup**: after merging child worktrees into `main`, remove each child worktree and local branch immediately (`orca worktree rm --environment local --worktree "path:<dir>" --delete-branch`).
- **No silent push**: never `git push` to `origin/main` (which deploys Cloudflare Workers production) until the user reviews the local preview and explicitly approves.
- **Sync changelog**: record shipped user-facing changes in `CHANGELOG.md`.
- **Standard command**:

```bash
node scripts/dispatch-worker.mjs --lane backend|frontend|review \
  [--backend-tier fast|flagship] [--frontend-tier flagship|logic|fast|lite] \
  [--review-scope backend-critical|milestone|standard] [--review-mode full|incremental] \
  [--base-commit <ref>] [--worktree current|new-child --name <slug>] \
  --task-title "<title>" --spec-file <path>
```

## Automation you must not disturb

- Digest commits arrive through a PR: `scripts/publish-digest.sh` pushes `digest/<date>`, `CI` validates schema and topics, and `digest-auto-merge` squash-merges it. Never push a digest straight to `main`.
- A **Report** is created by `report-on-publish.yml`, which calls `POST /api/reports/snapshot` with `Authorization: Bearer $CRON_SECRET` after a digest lands on `main`. There is no platform cron.
- `.ai-news-github-token`, `.env.local` and `CRON_SECRET` are secrets. Never commit, print, or inline them.

## Skills

Two scopes. Do not confuse them when a skill is missing.

**Vendored in this repo** — `.agents/skills/`, installed with `npx skills add ... -a universal`, pinned by `skills-lock.json`. Refresh with `npx skills update`; never hand-edit these directories.

| Skill | Use when |
|---|---|
| [vercel-react-best-practices](.agents/skills/vercel-react-best-practices/SKILL.md) | React/Next.js performance rules |
| [vercel-composition-patterns](.agents/skills/vercel-composition-patterns/SKILL.md) | Composable component APIs |
| [deploy-to-vercel](.agents/skills/deploy-to-vercel/SKILL.md) | Deploying or creating a preview |

**Installed globally** — `~/.agents/skills/`, user-level and deliberately *not* part of this repo. Install or refresh with `npx skills add mattpocock/skills -g`; a fresh clone will not have them.

| Skill | Use when |
|---|---|
| triage | Classifying and routing a new issue |
| to-spec | Turning a request into a written spec |
| to-tickets | Splitting a spec into implementable tickets |
| implement-spec | Implementing an approved spec or ticket set |
| code-review | Reviewing a branch/PR against standards and spec |
| diagnosing-bugs | Hard bugs and performance regressions |
| domain-modeling | Writing `GLOSSARY.md` or ADRs |
| grill-with-docs | Sharpening a design, emitting docs as it goes |
| codebase-design | Module boundaries and interface design |

## Agent skills config

### Issue tracker

Issues and specs live as GitHub issues in `HeShen-1/The-Tech-Ledger`, managed with the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context: one `GLOSSARY.md` at the repo root plus decisions in `docs/adr/`. See `docs/agents/domain.md`.

## Background reading

- `docs/RUNBOOK.md` — the loops we run (change → deploy → verify), local proxy setup, unofficial-endpoint caveats, and pitfalls already paid for
- `docs/ARCHITECTURE.md` — full system design and API contract
- `docs/PRD.md` — product requirements and success criteria
- `docs/digest-contract.md` — the markdown/JSON boundary the digest producer must honour
- `docs/releases.md` — the Model Releases dataset contract and curation policy
- `docs/adr/` — why the architecture is shaped this way; read before proposing changes
- `GLOSSARY.md` — the vocabulary issues, ADRs and code should use
- `CHANGELOG.md` — what has shipped
