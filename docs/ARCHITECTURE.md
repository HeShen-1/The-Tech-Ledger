# The Tech Ledger — Architecture

> Current as of 2026-11-29. Vocabulary follows `GLOSSARY.md`; the agent-facing contract is `AGENTS.md`. This document describes the code as it is today, not the architecture that earlier drafts described.

## 1. Overview

The Tech Ledger is a daily technology ledger presented as a print broadsheet. Each UTC day has at most one **Trending Edition** — a ranked list of **Signals** drawn from four **Sources** — and at most one **Digest Issue**, a curated set of AI-industry **Digest Items**. A **Report** for a day is created only when that day's Digest Issue is **Published**: one Publish, one Report. Nothing on the site is "live" in the streaming sense.

| Layer | Choice |
|---|---|
| Framework | Next.js 14, App Router, React Server Components and route handlers |
| Language | TypeScript 5, strict |
| Styling | Tailwind CSS 3.4 plus CSS tokens in `app/globals.css` |
| Motion | Framer Motion 11 |
| Cache | Redis-compatible KV via the deprecated `@vercel/kv` client |
| Sources | Firecrawl (GitHub Trending), Tavily (Hacker News, engineering blogs), Exa (arXiv) |
| Editorial | DeepSeek `deepseek-v4-flash` |
| Hosting | Vercel Hobby; no platform cron |

The system has three independent storage planes:

- **Trending Edition** — computed from upstream Sources and held in KV. It is disposable; losing it loses no content.
- **Digest Issues** — JSON files under `content/digest/`, versioned in git. This is the archive of record, and it is append-only.
- **Reports** — **Snapshots** and **Editorials** held in KV, created by a Publish. They are readable only while KV retains them.

```
                    +--------------------------------------+
   visitor -------->|  Next.js on Vercel (App Router)       |
                    |  static pages + dynamic route handlers|
                    +-----+--------------+-----------------+
                          |              |
             +------------v---+    +-----v------------------+
             | KV (Redis)     |    | content/digest/*.json  |
             | Trending cache |    | Digest Issues (git)    |
             | Snapshots      |    |                        |
             | Editorials     |    +------------------------+
             +------------+---+
                          |
             +------------v-----------------------------------+
             | Firecrawl  /  Tavily  /  Tavily  /  Exa        |
             | GitHub        Hacker News  blogs     arXiv      |
             +------------------------------------------------+
```

Current content: 72 Digest Issues containing 591 Digest Items, and 12 controlled **Topic** keys in `content/topics.json`. The production build prerenders 601 pages, 591 of which are Digest Item pages.

## 2. Rendering model

Every page is a server component. Pages read data through `lib/` on the server and pass it to presentational components as props; there is no signal fetching in the browser. The only client-side network call in the active UI is the navigation's cosmetic city lookup against `ipapi.co`, which falls back to a default label when it fails. Client state is limited to presentation: scroll position, in-view state, menu visibility, the Source filter, and the city label.

| Route | Kind | Build output | Behaviour |
|---|---|---|---|
| `/` | Static with ISR | Static | `revalidate = 3600`; rebuilt at most hourly, and on every deploy |
| `/news` | Static | Static | Every Digest Issue, newest first |
| `/digest/[date]/[n]` | SSG | SSG | `generateStaticParams` enumerates every Digest Item; `dynamicParams = false`, so unknown paths 404 instead of soft-404 |
| `/feed/digest.xml` | Static route handler | Static | `dynamic = "force-static"`; RSS for Digest Items |
| `/reports` | Static | Static | No `revalidate`; calendar and "Today's Report" panel are baked at build |
| `/reports/[date]` | Dynamic | Dynamic | On-demand; validates the date |
| `/reports/weekly/[week]` | Dynamic | Dynamic | On-demand; validates the ISO week |
| `/reports/monthly/[month]` | Dynamic | Dynamic | On-demand; validates the month |
| `/about`, `/api` | Static | Static | Static prose pages |
| `/api/trending`, `/api/sources`, `/api/reports/*` | Route handlers | Dynamic | `runtime = "nodejs"`, `dynamic = "force-dynamic"` |

Of the pages that render a Trending Edition, `/` is the only one rebuilt on a timer without a deploy, and only at most once per hour through incremental static regeneration. This is the daily edition model: a new edition normally arrives with the deploy that follows a Publish, not by re-querying the Sources on every request. The dynamic Report pages read KV per request. The navigation's "LIVE" badge is decorative and receives no live data.

`/reports` is static with no revalidation, so its "Today's Report" panel reflects the Trending Edition as of the last build. The dynamic Report pages read KV on demand.

The daily Report page has one deliberate exception to "a Report exists only after a Publish": for the current UTC day, if no Snapshot exists yet, the page renders the current Trending Edition and labels it as not yet published. A past date without a Snapshot returns 404 rather than showing today's data under a historical heading.

## 3. Data flows

### 3.1 Trending pipeline

```
Browser
  +-- / (static, revalidate 3600)
      +-- getTrending() .............................. lib/aggregator.ts
          +-- getCachedTrending() .................... KV: trending:daily:v2:YYYY-MM-DD
          |     +-- hit with at least one Signal ----> return { cached: true, stale: false }
          +-- miss --> coldPath() .................... in-flight dedup on key "trending"
                +-- buildTrending()
                    +-- fetchAllSources() ............ lib/sources.ts
                    |     +-- github      Firecrawl scrape of github.com/trending
                    |     +-- hackernews  Tavily search
                    |     +-- blog        Tavily search over nine engineering domains
                    |     +-- arxiv       Exa search
                    |     each request: 6s AbortController covering the body read
                    +-- deduplicateSignals() ......... lib/dedup.ts
                    +-- total = deduped.length ....... counted before the 20-Signal cap
                    +-- total == 0 ?
                    |     +-- trending:last exists ----> return it with stale: true
                    |     +-- otherwise --------------> empty response; nothing is cached
                    +-- transformToSignals() ......... per-Source 0-1 normalisation,
                    |                                 sha256 id, labels, read time
                    +-- rankSignals() ................ rank x exp(-ln2 x ageHours / halfLife)
                    +-- slice(0, 20)
                    +-- write trending:daily:v2:...  (TTL until next UTC midnight)
                        write trending:last          (no expiry)
```

The four Sources are fetched concurrently. A failing Source never rejects the whole build: each fetch is wrapped so its outcome and latency are recorded as `ok`, `timeout`, `error`, or `skipped` (a missing API key is a skip, not an error). Those records travel on the response and power the Source Desk.

| Source | Provider | Half-life | What it contributes |
|---|---|---|---|
| GitHub Trending | Firecrawl (scrape) | 6 h | Repositories with stars gained today |
| Hacker News | Tavily (search) | 12 h | Front-page technology stories |
| Tech blogs | Tavily (search, nine domains) | 48 h | Engineering posts |
| arXiv | Exa (semantic search) | 168 h | AI/ML papers |

`getSourceStatuses()` reads the `sources` array from the cached Trending Edition; a Source with no recorded run is reported as `unknown`. When KV is unavailable, no run history exists to read, so every Source reports `unknown`.

### 3.2 Digest pipeline

Digest Issues are produced outside this repository and enter through a reviewed PR. The repository is the publication boundary.

```
producer markdown (external)
  +-- scripts/md2digest.py <markdown> --print-date
      +-- content/digest/YYYY-MM-DD.json
          +-- scripts/validate-digests.mjs        (local check and CI gate)
              +-- scripts/publish-digest.sh
                  +-- branch digest/<date> from origin/main
                  +-- commit "news: digest YYYY-MM-DD" as ai-news-agent
                  +-- push digest/<date>
                  +-- gh pr create --base main
                      +-- CI "Digest schema" job
                          +-- digest-auto-merge: squash-merge when CI is green
                              +-- push to main
                                  +-- Vercel production deploy
                                  +-- report-on-publish.yml -> POST snapshot
```

`md2digest.py` maps the fixed markdown shape to JSON: it reads the H1 for the issue date, starts a new Digest Item at each `## `, matches the labelled fields, parses `**来源**` as a link, and parses `**主题**` into `topics[]`, requiring 1-3 keys per item.

`validate-digests.mjs` enforces `docs/digest-contract.md`: filename and `date` agree, `items` is non-empty, `n` is contiguous from 1, required string fields are present, `sourceUrl` is absolute http(s), the file is canonically formatted (two-space indent, trailing newline), every `topics` entry exists in `content/topics.json`, and an issue already on `main` may only gain `topics` (ADR-0004). A new issue must carry Topics. CI runs the same script with `fetch-depth: 0` and an explicit fetch of `origin/main` so the append-only comparison has a base revision.

`lib/digest.ts` reads the JSON at build time and at runtime through `getDigestDates`, `getDigest`, `getAllDigests`, `getDigestItem`, and `digestItemHref`. The consumers are `/news`, `/digest/[date]/[n]`, `/feed/digest.xml`, and the report Snapshot path. `next.config.mjs` adds `content/digest/**` to `outputFileTracingIncludes` for `/reports/**` and `/api/reports/**`; without it, the dynamic Report pages and the Snapshot route lose their Digest data in the serverless bundle.

The archive is append-only. Editing an already-published Digest Issue is forbidden except for the one sanctioned Topics backfill recorded in ADR-0004. As of this revision the archive still has no `topics` field on any of its 591 Digest Items: the validator permits the omission on pre-existing issues, requires Topics on new issues, and no page consumes Topics yet.

### 3.3 Reports pipeline

A Report is created by a Publish, not by a platform cron (ADR-0001). The trigger is a push to `main` that touches `content/digest/**`.

```
Publish (digest PR merged to main)
  +-- .github/workflows/report-on-publish.yml
      +-- POST /api/reports/snapshot   Authorization: Bearer $CRON_SECRET
          retried up to 6 times, 45s apart, until the deploy answers 200
          +-- snapshotDaily(date = today, in UTC) ........ lib/reports.ts
              +-- guards: KV available, date valid
              +-- getTrending() and getDigest(date)
              +-- no Signals -> return ok: false (the route answers 503)
              +-- build NewsRefs from the Digest Items
              +-- read the previous Snapshot, Editorial, and its timestamp
              +-- write report:daily:<date>            TTL 90 days
              +-- decide whether to regenerate the Editorial:
              |    no Editorial yet, or (6h cooldown elapsed AND
              |    the previous top-3 Signal URLs differ from the new ones)
              +-- generateAiSummary(...) -> report:daily:<date>:ai
              |                           report:daily:<date>:ai:time (TTL 1 day)
              +-- sadd report:dates <date>
              +-- if the date is a Monday:
              |    generateWeeklyReport(ISO week of date - 7 days)
              +-- if the date is the last day of its month:
                   generateMonthlyReport(that month)
```

The throttle reads the previous Snapshot *before* overwriting it. Reading after the write would compare the new top three Signals with themselves and never regenerate.

Weekly rollups cover the previous ISO week, because the trigger is the Monday Snapshot. They load the week's daily Snapshots and Editorials, deduplicate Signals by URL, keep the top 20, and ask DeepSeek to synthesise the daily Editorials (each truncated to 500 characters) into one weekly Editorial. Monthly rollups cover the month that just ended: they load that month's daily Snapshots, deduplicate Signals by URL, keep the top 20, and synthesise the weekly Editorials into one monthly Editorial. A month with no weekly Editorial still gets stored Signals, but no Editorial.

| Key | Contents | TTL |
|---|---|---|
| `report:daily:<YYYY-MM-DD>` | `StoredDailyReport`: `signals`, `snapshotAt`, `total`, `sources`, `newsCount` | 90 days |
| `report:daily:<date>:ai` | Editorial text | 90 days |
| `report:daily:<date>:ai:time` | Timestamp of the last Editorial generation | 1 day |
| `report:weekly:<YYYY-Www>` | `StoredRollup`: `signals`, `days`, `snapshotAt`, `week` | 365 days |
| `report:weekly:<week>:ai` | Editorial text | 365 days |
| `report:monthly:<YYYY-MM>` | `StoredRollup`: `signals`, `days`, `snapshotAt`, `month` | 365 days |
| `report:monthly:<month>:ai` | Editorial text | 365 days |
| `report:dates` | Set of dates that have a daily Snapshot | none |

Readers are `getDailyReport`, `getReportDates`, `getWeeklyReport`, and `getMonthlyReport`. The single-Report readers return `null` when KV is unavailable, the key is missing, or the date/week/month is invalid; `getReportDates` returns an empty array in those conditions, rejects malformed set members, and sorts newest first. The Report pages render the stored Editorial, then the stored Signals, then the Digest Items for that day.

`lib/ai-summary.ts` calls `https://api.deepseek.com/chat/completions` with `deepseek-v4-flash`. Daily Editorials receive up to 15 ranked Signals plus the day's Digest Items; weekly and monthly Editorials receive only the summaries beneath them (summary-of-summaries). A missing key or a failed call yields no Editorial; the Report page states that it has not been generated yet.

## 4. Caching and resilience invariants

Six invariants keep the Trending Edition cheap and honest. Do not break them.

1. **Daily cache key.** The Trending Edition is stored under `trending:daily:v2:YYYY-MM-DD`. The TTL is the number of seconds until the next UTC midnight, floored at 1 second so an expiry is never invalid. Manual refresh goes through the `x-refresh-token` header (`?refresh=` is still accepted) and requires `REFRESH_TOKEN`.
2. **In-flight dedup.** Concurrent cold-cache requests share one upstream fetch and one build through a module-level promise map. A second request does not multiply paid upstream calls.
3. **Never cache an empty result.** When every Source fails, the aggregator returns the non-expiring `trending:last` payload with `stale: true`; only a total miss with no history may return an empty response, and that response is not written to KV. A bad morning cannot freeze the site until midnight.
4. **Per-Source normalisation.** Each Source is ranked within itself to 0-1 before cross-Source comparison, then multiplied by its half-life decay. Without this, GitHub star counts evict Hacker News, blogs, and arXiv.
5. **One availability guard.** `kvAvailable()` is the single check used by every KV path. It accepts `KV_REST_API_URL` plus `KV_REST_API_TOKEN`, or the legacy `KV_URL`, and treats any value containing `xxx` as unprovisioned. Every read and write in `lib/cache.ts` and `lib/reports.ts` is guarded, so a missing KV configuration degrades the site instead of hanging it.
6. **UTC everywhere.** Day keys, cache TTLs, Report dates, ISO week keys, and page formatting all use UTC. No server-local time enters a key.

KV key inventory:

| Key | Contents | TTL |
|---|---|---|
| `trending:daily:v2:YYYY-MM-DD` | `TrendingResponse` | Until next UTC midnight, minimum 1 s |
| `trending:last` | Last successful `TrendingResponse` | None |
| `sources:latest` | `SourcesResponse` for `/api/sources` | 300 s |
| `report:*` | Snapshots and Editorials (see 3.3) | 90-365 days, as listed |

KV failures are logged with `console.error` and swallowed. A KV read failure is treated as a miss; a KV write failure still returns the freshly built data but does not guarantee it survives to the next request.

## 5. Ranking and deduplication

**Normalisation.** `normalizeRankBySource()` groups raw Signals by Source, sorts each group by its raw metric (GitHub stars today, Tavily relevance, Exa relevance), and assigns `1 - (index / (n - 1)) * 0.9`. The top Signal of a Source scores 1, the bottom scores 0.1, and a Source that returned exactly one Signal scores 1. Raw metrics never cross a Source boundary.

**Time decay.** `timeDecay()` computes `exp(-LN2 * ageHours / halfLife)`, where `ageHours` is measured from the Signal timestamp against `Date.now()`, and the half-life is 6 h for GitHub, 12 h for Hacker News, 48 h for blogs, and 168 h for arXiv. A Signal with an unparseable timestamp or a future timestamp receives a decay of 1 instead of a value above it.

**Ordering.** `rankScore = normalised rank * decay`. Signals are sorted by `rankScore` descending and sliced to 20. `total` is the number of unique Signals after deduplication and before the cap, so the masthead count can exceed the number of rows shown.

**Identity.** A Signal's `id` is the first 16 hex characters of `sha256(full URL)`. The URL itself is not truncated into the id, so two repositories on different paths cannot share a React key or DOM id.

**URL deduplication.** `normalizeUrl()` parses the URL, removes only known tracking parameters (`utm_*`, `ref`, `ref_src`, `fbclid`, `gclid`, `mc_cid`, `mc_eid`), keeps every other query parameter (Hacker News content lives in `item?id=...`), keeps hostname plus path with one trailing slash removed, and lowercases the result.

**Title deduplication.** `titleKey()` lowercases the title, replaces punctuation with spaces, treats every non-ASCII character as a letter (so CJK titles no longer collapse to an empty string), and collapses whitespace. Two titles are duplicates when Levenshtein similarity exceeds 0.85. If either key is empty, only byte-identical titles count as equal, which prevents every punctuation-only title from matching every other.

**Presentation fields.** `scoreLabel`, `sourceLabel`, `category`, `readTime`, and the timestamp are derived per Source. Read time is estimated from the summary at 200 words per minute, with a floor of 1 minute and `null` when there is no summary. GitHub categories are the repository language; arXiv uses a fixed research category, blogs a fixed engineering category, and Hacker News infers a category from the title.

## 6. Date and week handling

All date logic lives in `lib/reports.ts` and runs in UTC.

| Helper | Rule |
|---|---|
| `utcDateString(date)` | `date.toISOString().slice(0, 10)` |
| `isValidDate(value)` | `YYYY-MM-DD` shape, parses, and round-trips to the same UTC day |
| `isoWeekKey(date)` | ISO-8601 week; the owning year is the year of that week's Thursday |
| `isValidWeek(value)` | `YYYY-Www` shape and week number within that ISO year |
| `weekStartUtc(week)` | The Monday of that ISO week, at 00:00 UTC |
| `isValidMonth(value)` | `YYYY-MM` with month 01-12 |
| `monthOf(date)` | `date.slice(0, 7)` |

The daily cache key rolls on the UTC date and expires at the next UTC midnight. Report keys use the UTC day, the ISO week key, or the calendar month. Weekly generation is triggered by a Snapshot that lands on a Monday and covers the ISO week seven days earlier. Monthly generation is triggered by a Snapshot on the last UTC day of a month and covers that ending month.

Route parameters are validated before any data is read: an invalid date, ISO week, or month returns 404, as does a valid date with no Snapshot (except the current UTC day). The weekly and monthly pages derive their display labels from the same week and month arithmetic used for the storage keys, so the calendar and the key cannot disagree.

## 7. API surface

All route handlers export `runtime = "nodejs"` and `dynamic = "force-dynamic"`. Pages listed in section 2 are not part of this surface.

### `GET /api/trending`

Returns the Trending Edition. Optional refresh via the `x-refresh-token` header (`?refresh=` also accepted); refresh requires `REFRESH_TOKEN` and is compared with `timingSafeEqual`.

```ts
// TrendingResponse
{
  signals: Signal[];      // ranked, at most 20
  total: number;          // unique Signals before the cap
  cached: boolean;
  cachedAt: string | null;
  stale: boolean;         // true only when served from trending:last after a total failure
  sources?: SourceRun[];  // one per Source: status, latency, count, optional error
}
```

- `200` with `Cache-Control: public, s-maxage=60, stale-while-revalidate=300` on the normal path.
- `200` with `Cache-Control: no-store` on a successful refresh.
- `401 { error: "Invalid refresh token" }` when a refresh token is supplied and does not match.
- `503 { error: "Failed to fetch trending signals" }` only when the handler throws; an empty but well-formed result is a `200`.
- `maxDuration = 30`.

### `GET /api/sources`

Returns per-Source health. It first reads `sources:latest` from KV (TTL 300 s); on a miss it derives statuses from the cached Trending Edition and writes them back.

```ts
// SourcesResponse
{
  sources: { name: string; status: "ok" | "timeout" | "error" | "skipped" | "unknown"; latency: number; count: number }[];
  updatedAt: string;
}
```

- `200` with `Cache-Control: public, s-maxage=60, stale-while-revalidate=300`.
- `503 { error: "Failed to fetch source status" }` when the handler throws.

### `POST /api/reports/snapshot` and `GET /api/reports/snapshot`

Creates the day's Snapshot. Authentication is `Authorization: Bearer <CRON_SECRET>`, compared in constant time; the secret is never accepted from the query string. `GET` exists for the same handler so a manual or alternate trigger can use it.

- Optional `?date=YYYY-MM-DD`; invalid values return `400 { error: "Invalid date" }`. The default is the current UTC date.
- `401 { error: "Unauthorized" }` when the header is missing or wrong, or `CRON_SECRET` is unset.
- `200 { ok: true, key: "<date>", digestFound: boolean }` when a Snapshot is stored.
- `503 { ok: false, key, digestFound }` when KV is unavailable, there are no Signals, or the write fails.
- `500 { error: "Snapshot failed" }` on an unexpected throw.
- `maxDuration = 60`.

### `GET /api/reports/dates`

Returns every date with a daily Snapshot, newest first. A KV failure yields an empty array rather than an error.

```ts
{ dates: string[] }   // e.g. ["2026-11-29", "2026-11-28"]
```

### `GET /api/reports/[date]`

Returns one daily Snapshot plus its Editorial.

```ts
// StoredDailyReport & { aiSummary?: string }
{
  signals: Signal[];
  snapshotAt: string;
  total: number;
  sources: number;       // number of Source run records attached to the Trending Edition
  newsCount?: number;    // Digest Items on that day
  aiSummary?: string;
}
```

- `404 { error: "Not found" }` when no Snapshot exists for the date.
- `500 { error: "Failed" }` on an unexpected throw.

## 8. CI/CD and automation

A push to `main` deploys production on Vercel Hobby. `vercel.json` contains the build command and security headers only; it defines **no cron**.

`.github/workflows/ci.yml` runs four jobs on every push to `main` and every pull request against `main`:

| Job | What it does | Blocking |
|---|---|---|
| `check` | `npm ci`, `npx tsc --noEmit`, `npm run lint`, `npm run build` on Node 22 | Yes |
| `digest` | `fetch-depth: 0`, fetch `origin/main`, then `node scripts/validate-digests.mjs` | Yes |
| `audit` | `npm ci` and `npm audit` | No — `continue-on-error: true` and `npm audit || true` |
| `secret-scan` | Gitleaks action | Yes |

`.gitleaks.toml` extends the Gitleaks default rule set and allowlists `.env.example` plus the documented placeholder patterns. Before that extension the scan had no rules and could not fail.

`.github/workflows/digest-auto-merge.yml` listens for a completed `CI` workflow run. It merges only when the run succeeded, the event was a pull request, and the head branch starts with `digest/`; it finds the open PR for that branch and runs `gh pr merge --squash --delete-branch`.

`.github/workflows/report-on-publish.yml` listens for a push to `main` that touches `content/digest/**`. It requires the repository secret `CRON_SECRET`, uses the repository variable `SITE_URL` when present (defaulting to the live URL), and calls `POST /api/reports/snapshot` with the bearer token. It retries six times, 45 seconds apart, because the deployment may not be ready when the workflow starts, and fails the job if no attempt returns `200` with `"ok":true`.

Secrets in use: `FIRECRAWL_API_KEY`, `TAVILY_API_KEY`, `EXA_API_KEY`, `DEEPSEEK_API_KEY`, `REFRESH_TOKEN`, `CRON_SECRET`, and the KV credentials. `KV_REST_API_URL` plus `KV_REST_API_TOKEN` (or the legacy `KV_URL`) are the only variables the code's availability guard accepts.

## 9. Failure modes

| Condition | Behaviour | What the visitor sees |
|---|---|---|
| One Source fails | Its run is recorded as `timeout`, `error`, or `skipped`; the other Sources still contribute | Fewer Signals; the Source Desk shows the failure |
| Every Source fails, `trending:last` exists | The last good Trending Edition is returned with `stale: true`; nothing is cached | The previous edition, flagged Stale |
| Every Source fails, no history | Empty response, not cached | Empty Trending Edition |
| KV unavailable | `kvAvailable()` short-circuits every path; the aggregator fetches Sources without caching, `/api/sources` reports `unknown`, the Report archive is empty | Trending still renders; `/reports` shows no marked dates |
| KV read fails | Logged and treated as a miss | Fresh data, uncached |
| KV write fails | Logged; the response is still returned | Correct data for this request, no cache guarantee |
| DeepSeek key missing or call fails | No Editorial is stored | The Report says the Editorial is not generated yet |
| Snapshot: bad bearer token or unset secret | `401` | The publish workflow retries; it does not corrupt anything |
| Snapshot: invalid `?date=` | `400` | Nothing is written |
| Snapshot: no Signals, or KV write fails | `ok: false`, `503` | The publish workflow is marked failed |
| Deployment not ready when the publish workflow starts | Six attempts, 45 s apart | The Report appears after the next successful attempt |
| Invalid digest JSON | CI `digest` job fails; the PR cannot merge | No broken issue reaches `main` |
| Already-published Digest Issue edited | Validator rejects anything except added Topics | The PR cannot merge |
| Unknown Topic key | Validator rejects the issue | The PR cannot merge |
| Invalid date, week, or month in a Report URL | 404 | Not found |
| Past date with no Snapshot | 404 | Not found |

## 10. Known gaps

- **No tests.** There is no unit, integration, or end-to-end suite. The gate is `npx tsc --noEmit`, `npm run lint`, and `npm run build`; CI runs the same.
- **`@vercel/kv` is deprecated.** The code still imports it. ADR-0003 plans Upstash Redis for rate limiting the paid upstream calls, reporting Source health from Redis rather than from the cached Trending Edition, and versioning the cached Trending Edition. None of that is integrated; the import remains the current implementation.
- **The old hourly cron never ran.** Earlier revisions of this document described a Vercel cron that called the Snapshot route hourly. That cron was never functional (the route exported only `POST` while Vercel Cron issues `GET`, and the token lived in the query string), and the cron entry has been removed. It is recorded here only because this document previously described it as if it worked.
- **Topics are not in the archive or the UI.** `content/topics.json` fixes 12 Topic keys and the validator enforces 1-3 per Digest Item for new issues, but 0 of the 591 published Digest Items carry `topics`, no page reads the field, and the ADR-0004 backfill has not been applied. Topic pages are planned.
- **Search is planned.** ADR-0002 decides on a build-time index over `content/**`; no index or search route exists yet.
- **A public status page is planned.** Source health currently appears only on `/` and `/api/sources`.
- **The archive lives only in KV.** Snapshots and Editorials are not in git and expire (90 days for daily, 365 days for rollups); the digest archive is the durable part.
- **`/reports` is baked at build.** Its "Today's Report" panel does not update until the next deploy.
- **No rate limiting.** Nothing currently caps paid upstream calls beyond the daily cache and in-flight dedup.
