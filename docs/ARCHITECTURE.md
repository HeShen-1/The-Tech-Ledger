# The Tech Ledger — Architecture

> Current as of 2026-11-29. Vocabulary follows `GLOSSARY.md`; the agent-facing contract is `AGENTS.md`. This document describes the code as it is today.

## 1. Overview

The Tech Ledger is a daily technology ledger presented as a print broadsheet. A **Front Page** is built from that day's **Digest Issue**: masthead, one lead **Digest Item**, a few secondary Items, **The Wire** (ranked **Signals**), **Markets** (Market Entries), and the Inside Index. When today has no Digest Issue the Front Page falls back to the latest issue and says so; it never shows a placeholder story. **The Wire** is computed from three public, zero-key **Sources** — GitHub Trending, arXiv, Hugging Face. **Model Releases** is a hand-curated archive in git. A **Report** for a day is created only when that day's Digest Issue is **Published**: one Publish, one Report. Nothing is "live" in the streaming sense; the nav's LIVE badge is decorative. Current content: 72 Digest Issues containing 591 Digest Items; 172 Model Releases across five year files (2022–2026); 12 controlled **Topic** keys in `content/topics.json`. The build prerenders 591 Digest Item pages; no other page total is claimed here, because it depends on which mirrored and system routes a build emits.

| Layer | Choice |
|---|---|
| Framework | Next.js 14 App Router; server components plus route handlers; two root layouts in route groups |
| Language | TypeScript 5, strict; `import type`; no `any` |
| Styling | Tailwind CSS 3.4 plus design tokens and utility classes in `app/globals.css` |
| Motion | Framer Motion 11 (transform/opacity only) |
| Cache | Redis-compatible KV through the deprecated `@vercel/kv` client |
| Sources | Three zero-key endpoints: GitHub Trending HTML, the arXiv export API (Atom), the Hugging Face models API (JSON). No paid scrape or search API is called |
| Markets | Unofficial THS hot list and Eastmoney index quotes, filtered by a concept allow-list kept as content |
| Editorial | DeepSeek `deepseek-flash`; `DEEPSEEK_MODEL` overrides the model id |
| Search | Build-time JSON index at `/search-index.json`; lazy client fetch; no search service |
| Hosting | Vercel Hobby; no platform cron — Reports are publish-triggered |

## 2. Storage planes

Four planes, deliberately separate; ADR-0003 sets the boundary that Redis holds derived and coordination state only, never content. Two content files are configuration rather than data: `content/markets.json` (index codes, concept allow-list, bilingual attribution and disclaimer) and `content/topics.json` (controlled Topic vocabulary).

| Plane | Location | Lifetime | Loss means |
|---|---|---|---|
| Wire and Markets window | KV: `trending:hourly:v3:*`, `trending:last:v3`, `markets:hourly:v1:*`, `sources:latest` | Hours (health record 5 min; last-good Wire never expires) | A cold cache and one extra upstream fetch; no content lost |
| Digest archive | `content/digest/*.json`, in git | Permanent, append-only | Nothing — this is the archive of record |
| Reports | KV: `report:daily:*`, `report:weekly:*`, `report:monthly:*`, `report:dates` | 90 days (daily) or 365 days (rollups) | Past Report pages disappear; Digest Issues remain |
| Model Releases | `content/releases/<year>.json`, in git | Permanent; append-only in spirit | Nothing — validated at build, served statically |

## 3. System diagram

```
                visitor (zh unprefixed, en under /en)
                              |
                +-------------v--------------+
                |  middleware.ts: report     |
                |  date/week/month -> 404;   |
                |  ledger-lang -> 307 on a   |
                |  mirrored route only       |
                +-------------+--------------+
                              |
+-----------------------------v----------------------------------------+
|  Next.js 14 App Router on Vercel Hobby                               |
|  static / ISR: /, /en, /signals, /en/signals (3600 s), /releases,     |
|    /reports, /about, /api, /en mirrors      dynamic: /news,          |
|    /reports/[date], /reports/weekly|monthly  handlers: /api/*,        |
|    /feed/digest.xml, /search-index.json                              |
+----+----------------+----------------+---------------------+---------+
     |                |                |                     |
+----v-------+  +-----v------+  +------v------+   +----------v---------+
| KV hourly  |  | KV Reports |  | git content |   | build-time index   |
| trending:* |  | daily:*    |  | digest/     |   | 763 records        |
| markets:*  |  | weekly:*   |  | releases/   |   | (591 + 172)        |
| last/health|  | monthly:*  |  | markets.json|   |                    |
|            |  | dates set  |  | topics.json |   |                    |
+----+-------+  +-----^------+  +-------------+   +--------------------+
     |                |
     |                +-- Publish trigger: digest-auto-merge -> POST snapshot
+----v---------------------------------------------------------------+
| GitHub Trending (HTML) · arXiv API (Atom) · HF models (JSON)         |
| THS hot list · Eastmoney index quotes                               |
+---------------------------------------------------------------------+
```

## 4. Rendering model

Every page is a server component that reads through `lib/` and passes plain props to presentational components. Client state is presentation only: scroll/in-view state, menus, Wire/Signals tabs, the news manager bar, the Releases lab filter (via the History API, so the static page never round-trips), the search overlay and the language toggle. Two client-initiated network calls exist: the nav's cosmetic `ipapi.co` city lookup (failure keeps the default label) and the lazy `/search-index.json` fetch on the first overlay open. The two root layouts sit inside route groups — `app/(zh)/layout.tsx`, `app/(en)/layout.tsx` — so each edition renders its own `<html lang>`, nav and footer.

| Route | Rendering | Exported flags | Behaviour |
|---|---|---|---|
| `/` | Static + ISR | `revalidate = 3600`, `dynamic = "force-static"`, `fetchCache = "force-no-store"` | Front Page; Wire rail is 10 edited Signals; rebuilt at most hourly and on every deploy |
| `/en` | Static + ISR | same three | English Front Page, same components with `locale="en"` |
| `/news` | Dynamic per request | none; reading `searchParams` (`?date`, `?source`, `?q`) opts the route into dynamic rendering | Digest archive; `fs`-reads `content/digest/`, hence its `outputFileTracingIncludes` entry |
| `/en/news` | Dynamic per request | none, same reason | English chrome around the same archive; Items stay Chinese |
| `/signals` | Static + ISR | `revalidate = 3600`, `dynamic = "force-static"`, `fetchCache = "force-no-store"` | Complete Wire grouped by Source, plus the Markets table |
| `/en/signals` | Static + ISR | same three | English Signals page |
| `/releases` | Static | `dynamic = "force-static"` | Timeline from the dataset; `#year-<YYYY>` anchors; `?lab=` filter is client-side |
| `/en/releases` | Static | `dynamic = "force-static"` | English timeline, same dataset and anchors |
| `/reports` | Dynamic per request | `dynamic = "force-dynamic"`, `fetchCache = "force-no-store"` | Calendar plus the live "Today's Report" panel; reads the Wire (no-store fetches) and KV snapshots on request |
| `/en/reports` | Dynamic per request | `dynamic = "force-dynamic"`, `fetchCache = "force-no-store"` | English chrome around the same Reports component |
| `/about`, `/api`, `/en/about`, `/en/api` | Static | none | Prose pages; `/api` documents the five upstream endpoints |
| `/digest/[date]/[n]` | SSG | `generateStaticParams` over every Item, `dynamicParams = false` | 591 prerendered pages; an unknown path is a real 404 |
| `/reports/[date]` | Dynamic | `dynamic = "force-dynamic"`, `fetchCache = "force-no-store"` | One day's Snapshot; today without one renders the live Wire, labelled not yet published; any other date without one is 404 |
| `/reports/weekly/[week]`, `/reports/monthly/[month]` | Dynamic | `dynamic = "force-dynamic"`, `fetchCache = "force-no-store"` | ISO-week / calendar-month rollups; 404 when absent or the key is invalid |
| `/feed/digest.xml` | Static handler | `dynamic = "force-static"` | RSS over every Digest Item; `Cache-Control: public, max-age=3600` |
| `/search-index.json` | Static handler | `dynamic = "force-static"` | Build-time index; `Cache-Control: public, max-age=3600, s-maxage=86400` |
| `/api/trending` | Handler | `runtime = "nodejs"`, `dynamic = "force-dynamic"`, `fetchCache = "force-no-store"`, `maxDuration = 30` | Aggregated Wire |
| `/api/sources` | Handler | `runtime = "nodejs"`, `dynamic = "force-dynamic"`, `fetchCache = "force-no-store"` | Per-Source health |
| `/api/markets` | Handler | `runtime = "nodejs"`, `dynamic = "force-dynamic"`, `fetchCache = "force-no-store"`, `maxDuration = 30` | Markets feed |
| `/api/reports/snapshot` | Handler | `runtime = "nodejs"`, `dynamic = "force-dynamic"`, `fetchCache = "force-no-store"`, `maxDuration = 60` | Publish-triggered Snapshot (`POST` and `GET`) |
| `/api/reports/dates`, `/api/reports/[date]` | Handler | `runtime = "nodejs"`, `dynamic = "force-dynamic"`, `fetchCache = "force-no-store"` | Dates with a Snapshot; one Snapshot plus its Editorial |

`/reports` and `/en/reports` carry no `revalidate`/`dynamic` flag of their own; they read the Wire (whose Source fetches are `no-store`), Markets, `getSourceStatuses()` and `getReportDates()`, so Next opts them into per-request rendering. Both declare `fetchCache = "force-no-store"` so their KV reads cannot be poisoned by the Data Cache, exactly like every other KV-reading route (invariant 7). `next.config.mjs` declares two permanent redirects that keep retired links alive: `/status` → `/` (301) and `/search` → `/news` (301, query string carried, so `/search?q=...` lands on `/news?q=...`). `middleware.ts` runs before render on a fixed matcher (`/`, `/news`, `/signals`, `/releases`, `/about`, `/api`, `/reports`, `/reports/*`, `/en`, `/en/*`) and returns a plain 404 for a malformed or non-existent Report date, ISO week or month — `notFound()` inside a streamed page would flush the document with status 200. It cannot import `lib/reports.ts` (that pulls KV and `node:crypto`, unavailable in the edge runtime), so the date arithmetic is duplicated there on purpose.

## 5. Signals pipeline (The Wire)

```
page or /api/trending
  getTrending() .................................. lib/aggregator.ts
    KV trending:hourly:v3:YYYY-MM-DDTHH hit with >= 1 Signal -> { cached, stale: false }
    miss -> coldPath() ............................ in-flight dedup, key "trending"
      buildTrending()
        fetchAllSources() ........................ lib/sources.ts, Promise.all
          github (HTML) · arxiv (Atom) · huggingface (JSON); 9 s AbortController
          over the body read, each run recorded ok | timeout | error with latency and count
        deduplicateSignals() ..................... lib/dedup.ts
        total = deduped.length ................... before the 30-Signal cap
        total == 0 ? trending:last:v3 -> return it, cached: true, stale: true
                     no history -> empty response, nothing cached
        transformToSignals() ..................... per-Source 0-1 normalise, sha256 id
        rankSignals() ............................ rankScore x exp(-ln2 x ageHours / halfLife)
        slice(0, MAX_SIGNALS) .................... MAX_SIGNALS = 30
        setCachedTrending() (TTL to next UTC hour) + setLastGoodTrending() (no expiry)
```

Each adapter is a fetch plus a pure parser (`lib/sources/parsers.ts`), so a changed upstream format fails a unit test instead of inventing rows.

| Source | Endpoint | Parser | Within-Source metric | Half-life | What it contributes |
|---|---|---|---|---|---|
| GitHub Trending | `github.com/trending?since=daily` (server-rendered HTML) | `parseGitHubTrending` | Stars gained today | 6 h | Repositories; language becomes the category |
| arXiv | `export.arxiv.org/api/query?search_query=cat:cs.AI+OR+cat:cs.LG+OR+cat:cs.CL&sortBy=submittedDate&max_results=15` (Atom) | `parseArxivFeed` | Submission order, `max(1, entries - index)` | 168 h | Newest cs.AI/cs.LG/cs.CL papers; links are versionless abstract pages; timestamp is the publication date |
| Hugging Face | `huggingface.co/api/models?sort=trendingScore&direction=-1&limit=15` (JSON) | `parseHuggingFaceModels` | `trendingScore`, then `likes` | 24 h | Trending models, private ones skipped; summary is pipeline tag plus downloads (30 d) and likes |

`MAX_ITEMS_PER_SOURCE = 15`, so at most 45 raw Signals reach deduplication. GitHub exposes no per-repository timestamp and Hugging Face's `trendingScore` is already recency-weighted, so both use fetch time as their timestamp — decay starts at 1 and ages from the fetch; only arXiv carries a real publication date. A failing Source never rejects the build: each fetch becomes a `SourceRun` with `status: "ok" | "timeout" | "error" | "skipped"`, latency and count. `skipped` stays in the union for compatibility, but no current adapter produces it — there is no key to miss. The retired keys `hackernews` and `blog` survive in `lib/types.ts` (`RetiredSourceKey`) only because stored Report snapshots may contain them; nothing fetches them.

The Source Desk reads real run records: `getSourceStatuses()` takes the cached hourly window, falls back to `trending:last:v3` just after the hour rolls, and reports a Source with no record as `unknown`. `/api/sources` caches the derived response under `sources:latest` for 300 s. Two consumers read the ranked array differently: the Front Page calls `selectEditionSignals(signals, 10)` (`lib/wire.ts`), which walks each Source's ranked queue round-robin in the order github, arxiv, huggingface and then re-sorts the ten by `rankScore` — an edited edition, so a slow research week cannot let the two fast Sources fill every rail row. `/signals` does not use it: it renders `trending.signals` as returned, globally ranked up to 30, grouped by Source with tabs. `total` is the unique count after deduplication and before the cap, so the masthead can report more Signals than rows are shown.

## 6. Markets pipeline

```
getMarkets() ....................................... lib/markets.ts
  KV markets:hourly:v1:<UTC hour> healthy hit -> return
  otherwise coldPath() ............................. in-flight dedup, key "markets"
    Promise.allSettled([index quotes, hot names])
      Eastmoney push2 ulist.np: 1.000001, 0.399001, 0.399006 (上证, 深证成指, 创业板指)
      THS dq.10jqka.com.cn hot list (stock_type=a, type=hour)
      both: 9 s timeout, JSON, cache: "no-store"; healthy only if both fulfil
      and every configured index code came back; only a healthy payload is cached
```

`lib/markets/parsers.ts` is the brittle seam, fixture-tested. The hard rule: vendor commentary is never read — THS payloads carry an `analyse` essay and `analyse_title`, and neither field is touched. A parsed **Market Entry** has factual fields only plus a quote link whose exchange prefix is derived from the code.

| Source | Output | Filter |
|---|---|---|
| Eastmoney `push2.eastmoney.com` `ulist.np` | `MarketIndexQuote`: `name`, `code`, `price`, `change`, `changePercent`, `quoteUrl` (`quote.eastmoney.com/zs<code>.html`) | The three configured codes; a short response counts as a failure |
| THS `dq.10jqka.com.cn` hot list | `MarketHotName`: `name`, `code`, `changePercent`, `heat`, `concepts` (≤ 4), `quoteUrl` | Must carry an allow-listed concept tag; kept in vendor rank order up to `hotLimit` |

`content/markets.json` is the reviewable control surface: three index codes, `hotLimit` 10, a 26-term concept allow-list (算力, 大模型, AI, 人工智能, 芯片, 半导体, 先进封装, 存储芯片, CPO, 光模块, 光通信, PCB, 液冷, 服务器, 数据中心, 东数西算, 华为昇腾, 英伟达, 机器人, 人形机器人, 减速器, 智能驾驶, 自动驾驶, 具身智能, 多模态, ChatGPT) and the legal copy. `attribution` and `disclaimer` are `{ zh, en }` objects rendered for the current edition by the ticker, the Markets strip and the Signals markets tab. Degradation is visible and honest: when the feed is unhealthy the ticker and strip render nothing, the Signals markets tab shows an unavailable state, `/api/markets` answers `no-store`, and fresh rows are attempted on the next request rather than freezing a bad hour. Index names and hot names stay in vendor language by design — they are quotes, not copy — while compact heat units follow the edition (`亿`/`万` on Chinese pages, `B`/`M`/`K` on `/en`).

## 7. Digest pipeline

Digest Issues are produced outside this repository and enter through a reviewed PR. The repository is the publication boundary.

```
producer markdown (external)
  scripts/md2digest.py <markdown> --print-date -> content/digest/YYYY-MM-DD.json
    scripts/validate-digests.mjs ................ local check and CI gate
      scripts/publish-digest.sh
        convert in a temp dir; refuse a same-day re-publish; branch digest/<date>
        commit "news: digest YYYY-MM-DD" as ai-news-agent
        push digest/<date>; gh pr create --base main
          CI "Digest schema" job
            digest-auto-merge: squash-merge once CI is green
              push to main -> Vercel production deploy
              same workflow calls POST /api/reports/snapshot
```

`md2digest.py` maps the fixed markdown shape to JSON: it reads the H1 for the issue date, starts a new Digest Item at each `## `, matches the labelled fields by label rather than position, parses `**来源**` as a markdown link, and parses `**主题**` into `topics[]`. `validate-digests.mjs` enforces `docs/digest-contract.md`: filename and `date` agree, `items` is non-empty, `n` is contiguous from 1, required strings are present, `sourceUrl` is absolute http(s), the file is canonically formatted, every `topics` key exists in `content/topics.json` with 1–3 keys per Item, and an issue already on `main` may only gain `topics` — every other field must be byte-identical to the base revision (`DIGEST_BASE_REF`, default `origin/main`). A new issue must carry Topics. CI checks out with `fetch-depth: 0` and fetches `origin/main` so the append-only comparison has a base.

`lib/digest.ts` (`getDigestDates`, `getDigest`, `getAllDigests`, `getDigestItem`, `digestItemHref`) is read by the Front Page, `/news`, `/digest/[date]/[n]`, `/feed/digest.xml` and the Snapshot path. `next.config.mjs` lists `content/digest/**` in `outputFileTracingIncludes` for `/`, `/news`, `/en`, `/en/news`, `/reports/**` and `/api/reports/**`; without it runtime readers lose the archive in the serverless bundle.

The archive is append-only: editing a published issue is forbidden. ADR-0004, the single sanctioned Topics backfill, was **withdrawn before it ran**, so the archive was never rewritten. The newest issue (`2026-11-29`, 10 Items) carries 1–3 Topics per Item; the 71 earlier issues (581 Items) carry none. The validator requires Topics on new issues and permits their absence on pre-existing ones. No page reads `topics` yet.

## 8. Reports pipeline

A Report is created by a Publish, not a platform cron (ADR-0001). The trigger is the digest merge above; DeepSeek is reached only from this snapshot path (`lib/ai-summary.ts`), never from a page.

```
Publish (digest PR merged to main)
  digest-auto-merge.yml (report-on-publish.yml covers a human push)
    POST /api/reports/snapshot  Authorization: Bearer $CRON_SECRET
      up to 6 attempts, 45 s apart, until the deploy answers 200 with ok:true
      snapshotDaily(date = today, UTC) .......... lib/reports.ts
        guards + trending + digest; no Signals -> ok: false (503)
        read the previous Snapshot, Editorial and its timestamp
        write report:daily:<date> (top 20 Signals)           TTL 90 days
        regenerate the Editorial when none exists, or the 6 h cooldown
          elapsed AND the previous top-3 Signal URLs changed
          -> report:daily:<date>:ai (90 d) and :ai:time (1 d)
        sadd report:dates <date>; Monday: weekly rollup for the previous ISO
        week; last UTC day of a month: monthly rollup for that month
```

The throttle reads the previous Snapshot *before* overwriting it; reading after would compare the new top three Signals with themselves and never regenerate. Weekly and monthly generation run after the daily write inside their own `try`, so a rollup failure does not fail a Snapshot that already succeeded. The handler reports the Editorial outcome separately as `editorial: "stored" | "skipped" | "failed" | "unset"` — `ok: true` does not mean an Editorial exists. Weekly rollups cover the previous ISO week, because the trigger is the Monday Snapshot: they load that week's daily Snapshots and Editorials, deduplicate Signals by URL, keep the top 20, and ask DeepSeek to synthesise the daily Editorials (each truncated to 500 characters). Monthly rollups cover the month that just ended: they load its daily Snapshots, deduplicate by URL, keep the top 20, and synthesise the weekly Editorials. A month with no weekly Editorial still gets stored Signals but no Editorial.

Readers are `getDailyReport`, `getReportDates`, `getWeeklyReport` and `getMonthlyReport`. A single-Report reader returns `null` when KV is unavailable, the key is missing or the date/week/month is invalid; `getReportDates` returns an empty array in those conditions, rejects malformed set members and sorts newest first. Pages render the stored Editorial, then the stored Signals, then that day's Digest Items. The daily page has one deliberate exception to "a Report exists only after a Publish": for the current UTC day without a Snapshot it renders the current Wire and says the Snapshot is not published; a past date without one is 404.

`lib/ai-summary.ts` posts to `https://api.deepseek.com/chat/completions` with `deepseek-flash` (overridable). Daily Editorials receive up to 15 ranked Signals plus the day's Digest Items; weekly and monthly Editorials receive only the summaries beneath them (summary-of-summaries). `max_tokens` defaults to 8192 because reasoning-capable models otherwise return empty `content`; a missing key or a failed or empty response yields no Editorial.

## 9. Search

The index is produced by the build from the same commit that renders the pages (ADR-0002, amended to include Model Releases), so it cannot disagree with them.

| Piece | Where | Behaviour |
|---|---|---|
| Builder | `lib/search.ts` | `buildSearchIndex()` = `toSearchItems(getAllDigests())` + `toReleaseSearchItems(getReleases())` |
| Payload | `lib/search-types.ts` | `{ version, items }`; Digest records carry `date`, `n`, `title`, `summary` (140 chars), `sourceName`; Release records carry `slug`, `date`, `model`, `lab`, `type`, `openWeights` and both language notes (160 chars each) |
| Version | `lib/search-types.ts` | `SEARCH_INDEX_VERSION = 2`; bump when the item shape changes |
| Budget | `lib/search.ts` | `MAX_INDEX_BYTES = 1_000_000`; exceeding it throws during the build rather than shipping a slow overlay |
| Endpoint | `app/search-index.json/route.ts` | `force-static`; 763 records at the time of writing (591 Digest Items + 172 Model Releases) |
| Client | `components/search-overlay.tsx` | Fetches `${SEARCH_INDEX_PATH}?v=2` on first open, caches for the page session, rejects a payload whose `version` differs |
| Scoring | `lib/search-query.ts` | Lowercase whitespace tokens; title hit scores `10 - min(index, 8)`, source/lab 4, summary 2; every token must match; ties go to the newer date |

Results are grouped rather than flattened: Digest Items first, Model Releases second, each capped at `MAX_RESULTS_PER_GROUP = 10`, so one kind cannot crowd out the other. A Digest result links to `/digest/<date>/<n>`; a Release result deep-links to `/releases#<slug>`, or `/en/releases#<slug>` on the English edition — the same id the timeline card carries; on the Releases page itself the anchor only changes the hash. `/news` keeps its own inline search, Digest-only: it builds items with `toSearchItems(digests)`, narrows by `?date` when present, scores with the same `rankSearchItems`, groups hits by issue date, caps the rendered set at `NEWS_MAX_RESULTS = 80` and offers a Source filter derived from the matches.

## 10. Model Releases

`content/releases/<year>.json` is a hand-curated dataset of **Model Releases**, one dated release event per entry, each backed by a link to the lab's own announcement. Never scraped, never generated at render time; the curation contract is `docs/releases.md`.

| Piece | Detail |
|---|---|
| Files | `2022.json` (2 entries; the ChatGPT era opens the archive at `2022-11-01`), `2023.json` (25), `2024.json` (43), `2025.json` (58), `2026.json` (44) — 172 entries, 2022-11 → present |
| Entry | `slug` (`YYYY-MM-DD-<lab>-<model-slug>`, permanent anchor id), `date`, `lab`, `model`, `type` (8 values), `openWeights`, optional `parameters`, `officialUrl`, `note.zh`, `note.en` |
| Registries | 27 labs (11 global, 16 China) and 8 release types in `lib/releases/schema.ts`; an unknown lab or type is rejected |
| Validation | At load: real date in range, year file matches the date, slug shape/date prefix/lab prefix/global uniqueness, `officialUrl` parses and is not a search page, aggregator, Wikipedia, Hugging Face model card or GitHub repo, both notes present in the right language at 12–180 characters |
| Reader | `lib/releases.ts` merges the year files newest-first, asserts unique slugs across the dataset and caches the validated array for the process lifetime; a malformed entry throws during the build |
| Page | Statically rendered timeline (`components/pages/releases-page.tsx`, `components/releases-timeline.tsx`) with `#year-<YYYY>` sections, per-lab chips in `?lab=<id>` read and written through the History API, and a stats line (total, labs, earliest, latest, open weights) |

Each entry's note ships in both languages, authored in the dataset rather than translated at render time: the Chinese page shows `note.zh`, `/en/releases` shows `note.en`. Because the whole dataset is rendered into static HTML, the lab filter only narrows what is visible and never triggers a request.

## 11. Bilingual chrome

Chinese is the default edition at the unprefixed URLs; English is additive under `/en` for the seven chrome-heavy route bases in `MIRRORED_BASES`: `/`, `/news`, `/signals`, `/releases`, `/reports`, `/about`, `/api`. Everything else — Digest Item pages and daily/weekly/monthly Report pages — is Chinese only and has no counterpart.

| Concern | Implementation |
|---|---|
| Locale mapping | `lib/i18n.ts`: `localeFromPathname` (`/en` and `/en/...` are English; everything else, including `/enigma`, is Chinese), `basePathFromPathname`, `localizedHref`, `counterpartHref` |
| Toggle | `components/language-toggle.tsx` resolves `counterpartHref(usePathname())`, writes `ledger-lang` (one year, `path=/`, `samesite=lax`, `secure` on https, not HttpOnly — only the middleware reads it) and does a full document load to the counterpart while preserving the query string so `/news` filters survive. On a Chinese-only detail page `counterpartHref` is `null` and the toggle renders nothing |
| Remembered preference | `middleware.ts` redirects a mirrored request with a 307 only when the cookie holds a different locale. No cookie (first visit) means no redirect: no browser-language sniffing, hence no redirect loop |
| Alternates | `lib/hreflang.ts` `bilingualAlternates(locale, base, { query })` emits a self-canonical, `hreflang` `zh-CN`, `en` and `x-default` (Chinese), and keeps the site-wide RSS autodiscovery link; `/news` passes the current filter string so both sides advertise the same view |
| Metadata | Each mirrored page exports `generateMetadata` resolving copy for its locale; the English Front Page describes the issue instead of pasting Chinese prose into an English description |
| Copy | `lib/chrome.ts` holds nav, footer, search-overlay and toggle strings; `lib/page-copy.ts` holds Front Page, News, Signals, Markets and Releases copy. Unit-carrying formatters take the `Locale` (`formatHeat`) |
| Content | Not translated. Digest Items are Chinese; market rows and index names stay in vendor language; Report bodies and Editorials are Chinese; Release notes carry both languages in the dataset |

A new mirrored route needs its `/en` counterpart, a `bilingualAlternates` call and a `MIRRORED_BASES` entry, or toggle, redirects and `hreflang` silently disagree.

## 12. Caching and resilience invariants

Seven invariants keep The Wire and Markets cheap and honest. Do not break them.

1. **Hourly window key.** The Wire lives under `trending:hourly:v3:YYYY-MM-DDTHH`, Markets under `markets:hourly:v1:YYYY-MM-DDTHH`, suffixed with the UTC hour (`toISOString().slice(0, 13)`). TTL is the seconds until the next UTC hour, floored at 1 s because Redis rejects a zero expiry. The version segment is bumped when the cached shape changes. Manual refresh uses the `x-refresh-token` header (`?refresh=` still accepted), is compared with `timingSafeEqual` and requires `REFRESH_TOKEN`; a refresh skips the cache read, rebuilds, writes and answers `no-store`.
2. **In-flight dedup.** Concurrent cold-cache requests share one upstream fetch and one build through a module-level promise map — `"trending"` in `lib/aggregator.ts`, `"markets"` in `lib/markets.ts` — cleared in `finally`.
3. **Never cache an empty or failed result.** When every Source fails the aggregator returns `trending:last:v3` with `stale: true`; only a total miss with no history may return an empty response, and that response is not written. `getTrending()` also refuses a cached payload with zero Signals. Markets cache only a healthy payload. A bad hour must not freeze the site until the next one.
4. **Per-Source normalisation.** Each Source is ranked 0–1 within itself before cross-Source comparison, then multiplied by its half-life decay; without it, GitHub star counts or a Hugging Face trending score would evict arXiv.
5. **One availability guard.** `kvAvailable()` in `lib/cache.ts` is the single check every KV path uses. It accepts `KV_REST_API_URL` plus `KV_REST_API_TOKEN`, or the legacy `KV_URL`, and treats any configured value containing `xxx` as unprovisioned. Every read and write in `lib/cache.ts` and `lib/reports.ts` is guarded, so missing KV degrades the site instead of hanging it; failures are logged with `console.error` and swallowed, a read failure counting as a miss and a write failure still returning the built data.
6. **UTC everywhere.** Hour keys, TTL boundaries, Report dates, ISO week keys, "today" checks and display formatting all use UTC; no server-local time enters a key or a comparison.
7. **KV reads bypass the Next Data Cache.** `@vercel/kv` issues its REST calls through `fetch` with `cache: "default"`, and the Data Cache survives a deployment, so an early empty read can stick forever. Every page or route that reads KV on a request sets `fetchCache = "force-no-store"`. Two exceptions are deliberate: `/reports` reads KV only during static generation, and `/api/reports/snapshot` relies on `dynamic = "force-dynamic"` alone.

| Key | Contents | TTL | Writer |
|---|---|---|---|
| `trending:hourly:v3:YYYY-MM-DDTHH` | `TrendingResponse` | Until the next UTC hour, minimum 1 s | `lib/aggregator.ts` |
| `trending:last:v3` | Last successful `TrendingResponse` | None | `lib/aggregator.ts` |
| `markets:hourly:v1:YYYY-MM-DDTHH` | `MarketsResponse`, healthy only | Until the next UTC hour, minimum 1 s | `lib/markets.ts` |
| `sources:latest` | `SourcesResponse` | 300 s | `/api/sources` |
| `report:daily:<YYYY-MM-DD>` | `StoredDailyReport`: ≤ 20 Signals, `snapshotAt`, `total`, `sources`, `newsCount` | 90 days | `snapshotDaily` |
| `report:daily:<date>:ai` | Editorial text | 90 days | `snapshotDaily` |
| `report:daily:<date>:ai:time` | Last Editorial generation timestamp | 1 day | `snapshotDaily` |
| `report:weekly:<YYYY-Www>` | `StoredRollup`: ≤ 20 Signals, `days`, `snapshotAt`, `week` | 365 days | `generateWeeklyReport` |
| `report:weekly:<week>:ai` | Editorial text | 365 days | `generateWeeklyReport` |
| `report:monthly:<YYYY-MM>` | `StoredRollup`: ≤ 20 Signals, `days`, `snapshotAt`, `month` | 365 days | `generateMonthlyReport` |
| `report:monthly:<month>:ai` | Editorial text | 365 days | `generateMonthlyReport` |
| `report:dates` | Set of dates owning a daily Snapshot | None | `snapshotDaily` |

## 13. Ranking and deduplication

**Normalisation and time decay.** `normalizeRankBySource()` groups raw Signals by Source, sorts each group by its raw metric, then assigns `1 - (index / (n - 1)) * 0.9`: the top Signal of a Source scores 1, the bottom 0.1, and a Source that returned exactly one Signal scores 1; raw metrics never cross a Source boundary. `timeDecay()` then computes `exp(-LN2 * ageHours / halfLife)` against `Date.now()`, with the half-lives from section 5 (6 h / 168 h / 24 h). A Signal with an unparseable timestamp, or one in the future, receives a decay of 1 rather than a value above it.

**Ordering.** `rankScore = normalised rank * decay`; Signals sort by `rankScore` descending and slice to 30. There is no explicit tie-break, so equal scores keep arrival order — the adapters' fetch order — because `Array.prototype.sort` is stable.

**Identity and URL deduplication.** A Signal's `id` is the first 16 hex characters of `sha256(full URL)`; hashing the whole URL keeps two repositories on different paths from sharing a React key or DOM id. `normalizeUrl()` parses the URL, removes only known tracking parameters (`utm_source`, `utm_medium`, `utm_campaign`, `utm_term`, `utm_content`, `ref`, `ref_src`, `fbclid`, `gclid`, `mc_cid`, `mc_eid`), keeps every other query parameter, keeps hostname plus path with one trailing slash removed, and lowercases the result; an unparseable URL is compared lowercased as-is.

**Title deduplication.** `titleKey()` lowercases, turns punctuation into spaces, keeps all non-ASCII letters (so CJK titles no longer collapse to an empty string) and collapses whitespace. Two titles are duplicates when Levenshtein similarity strictly exceeds 0.85; if either key is empty, only byte-identical raw titles count as equal.

**Presentation fields.** `scoreLabel`, `sourceLabel`, `category`, `readTime` and the timestamp are derived per Source. Read time is 200 words per minute with a floor of 1 minute and `null` when there is no summary. Categories come from the platform: repository language on GitHub, primary category on arXiv, pipeline tag or library on Hugging Face.

## 14. Date and week handling

All date logic is UTC. `lib/reports.ts` owns the Report keys; `lib/news.ts` owns the archive helpers that client components also import.

| Helper | Module | Rule |
|---|---|---|
| `utcDateString` / `isValidDate` | `reports.ts` | `toISOString().slice(0, 10)`; `YYYY-MM-DD` shape that parses and round-trips to the same UTC day |
| `isoWeekKey(date)` | `reports.ts` | ISO-8601 week; the owning year is the year of that week's Thursday |
| `isValidWeek`, `weekStartUtc` | `reports.ts` | `YYYY-Www` within its ISO year; the Monday of that week at 00:00 UTC |
| `isValidMonth`, `monthOf` | `reports.ts` | `YYYY-MM`, month 01–12; `date.slice(0, 7)` |
| `utcToday` / `isValidDateKey` | `news.ts` | `toISOString().slice(0, 10)`; `YYYY-MM-DD` and a real calendar day (rejects `2026-02-30`) |
| `defaultIssueDate`, `isFallbackEdition` | `news.ts` | Today when it has an issue, else the newest; the second flips the "Not yet published" notice |
| `issueNeighbours`, `issueNumber` | `news.ts` | Previous/next issue in a newest-first list; the issue's ordinal in the archive |

`middleware.ts` duplicates the date, week and month validation for the pre-render 404 because the edge runtime cannot import `lib/reports.ts`. Weekly generation is triggered by a Snapshot on a Monday and covers the ISO week seven days earlier; monthly generation is triggered by a Snapshot on a month's last UTC day and covers that month. The Front Page, `/news` and the daily Report page all decide "today" from the same UTC string, so a visitor east or west of UTC never sees a different edition than the key names.

## 15. API surface

All route handlers export `runtime = "nodejs"`; the KV-reading ones also run `dynamic = "force-dynamic"` and `fetchCache = "force-no-store"` (the snapshot handler has only the former). `/feed/digest.xml` and `/search-index.json` are `force-static`.

### `GET /api/trending`

Optional refresh via the `x-refresh-token` header (`?refresh=` accepted); requires `REFRESH_TOKEN` and is compared in constant time.

```ts
// TrendingResponse; `sources` holds one SourceRun { source, status, latency, count, error? } per Source
{ signals: Signal[]; total: number;          // ranked, at most 30; unique count before the cap
  cached: boolean; cachedAt: string | null; stale: boolean;   // stale: from trending:last:v3 only
  sources?: SourceRun[] }
```

`200 Cache-Control: public, s-maxage=60, stale-while-revalidate=300` on the normal path, a well-formed empty result included; `200 no-store` on a successful refresh; `401 { error: "Invalid refresh token" }` for a wrong token; `503 { error: "Failed to fetch trending signals" }` only when the handler throws. `maxDuration = 30`.

### `GET /api/sources`

```ts
// SourcesResponse
{ sources: { name: string; status: "ok" | "timeout" | "error" | "skipped" | "unknown";
             latency: number; count: number }[]; updatedAt: string }
```

Reads `sources:latest` (TTL 300 s) and, on a miss, derives the statuses from the cached Wire (falling back to `trending:last:v3`) before writing them back. `200` with the same `s-maxage=60` header; `503 { error: "Failed to fetch source status" }` when the handler throws.

### `GET /api/markets`

```ts
// MarketsResponse — attribution and disclaimer are { zh, en } objects, not strings
{ indices: MarketIndexQuote[];   // name, code, price, change, changePercent, quoteUrl
  hot: MarketHotName[];          // name, code, changePercent, heat, concepts, quoteUrl
  updatedAt: string; healthy: boolean;
  attribution: { zh: string; en: string }; disclaimer: { zh: string; en: string } }
```

`200` healthy with `s-maxage=60` and stale-while-revalidate; `200` unhealthy with `no-store`, so a degraded payload cannot stick at the CDN; `503 { error: "Failed to fetch markets" }` when the handler throws. `maxDuration = 30`.

### `POST /api/reports/snapshot` (and `GET`)

`Authorization: Bearer <CRON_SECRET>`, compared in constant time; the secret is never accepted from the query string. `GET` exists so a manual trigger can reuse the handler. Optional `?date=YYYY-MM-DD`, defaulting to the current UTC date. Answers `400 { error: "Invalid date" }`; `401 { error: "Unauthorized" }` when the header is missing or wrong, or the secret is unset; `200 { ok: true, key, digestFound, editorial }` when stored, `editorial` being `"stored" | "skipped" | "failed" | "unset"`; `503 { ok: false, key, digestFound, editorial }` when KV is unavailable, there are no Signals, or the write fails; and `500 { error: "Snapshot failed" }` on an unexpected throw. `maxDuration = 60`.

### `GET /api/reports/dates` and `GET /api/reports/[date]`

```ts
{ dates: string[] }        // newest first; always 200, empty on a KV failure
{ signals: Signal[]; snapshotAt: string; total: number;
  sources: number; newsCount?: number; aiSummary?: string }   // StoredDailyReport
```

`/api/reports/[date]` answers `404 { error: "Not found" }` when no Snapshot exists for the date (invalid dates included) and `500 { error: "Failed" }` on an unexpected throw; `sources` is the number of Source run records attached to the edition the Snapshot captured.

### `GET /search-index.json`

A static build artefact, not a route that reads storage:

```ts
{ version: 2, items: [
  { kind: "digest",  date: "2026-11-29", n: 1, title: "…", summary: "…", sourceName: "…" },
  { kind: "release", slug: "2026-11-03-openai-gpt-6", date: "…", model: "GPT-6",
    lab: "OpenAI", type: "llm", openWeights: false, summary: { zh: "…", en: "…" } } ] }
```

`Cache-Control: public, max-age=3600, s-maxage=86400`. The client appends `?v=2`; the query does not change the payload, it only defeats a stale long-cached response after a format bump.

## 16. CI/CD and automation

A push to `main` deploys production on Vercel Hobby. `vercel.json` carries the install/build/dev commands and security headers; it defines **no cron**.

`.github/workflows/ci.yml` runs four jobs on every push to `main` and every pull request against it, all on Node 22:

| Job | Steps | Blocking |
|---|---|---|
| `check` | `npm ci`, `npx tsc --noEmit`, `npm run lint`, `npm test`, `npm run build` | Yes |
| `digest` | `fetch-depth: 0`, fetch `origin/main`, then `node scripts/validate-digests.mjs` | Yes |
| `audit` | `npm ci`, then `npm audit` with its exit status ignored | No (`continue-on-error: true`) |
| `secret-scan` | Gitleaks over full history | Yes |

`npm test` is Node's built-in runner over `tests/**/*.test.mjs`: the three Source parsers against checked-in fixtures, Markets parsing and allow-list filtering (including that vendor commentary never leaks), Wire election interleaving, the Releases schema and failure paths plus the real dataset, the search index (shape, size budget, anchors, grouping, language fields) and the bilingual toggle/hreflang mapping. `npm run validate:digest` and `npm run validate:releases` are the local dataset checks.

Two workflows run the automation. `digest-auto-merge.yml` listens for a completed `CI` run and merges only when the run succeeded, the event was a pull request and the head branch starts with `digest/`; it finds the open PR and runs `gh pr merge --squash --delete-branch`, then calls `POST /api/reports/snapshot` itself — not redundant, because the merge uses `GITHUB_TOKEN`, whose pushes do not trigger other workflows (GitHub's recursion guard), so publish-to-snapshot cannot rely on the push event. `report-on-publish.yml` listens for a push to `main` touching `content/digest/**` and can be dispatched by hand for a backfill: it requires the repository secret `CRON_SECRET`, uses the repository variable `SITE_URL` when set (defaulting to the live URL), and retries six times 45 seconds apart because the deployment may not be ready when the workflow starts, failing the job if no attempt returns `200` with `"ok":true`.

Configuration in use: `CRON_SECRET` (snapshot bearer), `SITE_URL` (repository variable), `DEEPSEEK_API_KEY`, `REFRESH_TOKEN`, the KV credentials (`KV_REST_API_URL` plus `KV_REST_API_TOKEN`, or legacy `KV_URL`), `NEXT_PUBLIC_SITE_URL` for canonical URLs, and `.ai-news-github-token` or `GH_TOKEN` for the publish script. `FIRECRAWL_API_KEY`, `TAVILY_API_KEY` and `EXA_API_KEY` stay provisioned as **reserved and unused**: no code path calls them, and `.env.example` says so.

## 17. Failure modes

| Condition | Behaviour | What the visitor sees |
|---|---|---|
| One Source fails | Its run is recorded as `timeout` or `error`; the others still contribute | Fewer Signals of that kind; the Source Desk shows the failure |
| All three fail, `trending:last:v3` exists | That payload returns with `stale: true`; nothing is cached | The previous Wire, flagged Stale |
| All three fail, no history | Empty response, not cached | An empty Wire |
| Markets index quotes or hot list fail | `healthy: false`, not cached, retried next request | Ticker and strip hidden; Signals markets tab unavailable |
| KV unavailable | Every path short-circuits; the Wire is fetched uncached per request; `/api/sources` reports `unknown`; the Report archive is empty; a Snapshot answers `503` | The site still renders; `/reports` shows no marked dates |
| A KV read or write fails | Logged and swallowed; a read is a miss, a write returns the built data uncached | Fresh data, no cache guarantee |
| DeepSeek missing, failing, or empty content | No Editorial stored; `editorial` is `unset` or `failed` | The Report says the Editorial is not generated yet; the Snapshot can still be `ok` |
| Snapshot: bad bearer token or unset `CRON_SECRET`, or invalid `?date=` | `401` / `400`; nothing is written | The workflow retries, then fails; nothing is corrupted |
| Snapshot: no Signals, write failure, or no KV | `ok: false`, `503` | The workflow is marked failed |
| Deploy not ready when the workflow starts | Six attempts, 45 s apart | The Report appears after a later attempt or a manual re-run |
| Invalid digest JSON, Topics, or an edited published issue | The CI `digest` job fails; the PR cannot merge | No broken issue reaches `main` |
| Malformed release entry, duplicate slug, wrong year file | `lib/releases.ts` throws at load, so `npm run build` fails | No deploy; the previous deployment keeps serving |
| Search index over budget | `buildSearchIndex()` throws during the build | No deploy with a bloated overlay |
| Invalid or unavailable route (bad date/week/month, past date without a Snapshot, unknown Digest Item) | `middleware.ts` 404 before render, `notFound()`, or `dynamicParams = false` | Not found |

## 18. Known gaps

- **No end-to-end suite.** The unit layer is real — parsers, Markets filtering, Wire interleaving, the Releases schema and dataset, search index shape/budget/anchors, and the bilingual mapping — but nothing exercises a rendered page, a route handler over HTTP, or a full publish-to-snapshot run.
- **`@vercel/kv` is deprecated.** The code still imports it. ADR-0003 accepted the move to Upstash Redis and scoped Redis to derived state; the migration has not landed, and Source health is still derived from the cached Wire rather than from Redis.
- **The Report archive lives only in KV.** Snapshots and Editorials are not in git and expire (90 days daily, 365 days rollups); the Digest archive is the durable part.
- **`/reports` renders per request.** It reads the Wire, Markets and KV snapshots on demand (no-store fetches, so Next does not prerender it), which keeps its calendar current but costs a render per visit; the Report detail pages are dynamic for the same reason.
- **Topics are still unused.** The newest issue carries 1–3 Topics per Item and new issues must, but 581 of 591 archived Items have none, ADR-0004's backfill was withdrawn, and no page reads the field. Topic navigation is unbuilt.
- **No rate limiting.** Nothing caps upstream calls beyond the hourly window, in-flight dedup and the 300-second health cache. Only the `/api/trending` refresh path is token-gated.
- **Two bilingual limits are by design.** Market rows and index names stay in vendor language — they are quotes, not copy — so the English table still reads 上证指数 and Chinese stock names, with only units, attribution and disclaimer localized; and Digest Item and Report pages have no `/en` counterpart or `hreflang`/canonical pair, so the toggle disappears there.
- **The search index is one JSON document.** 763 records at about 360 KiB sit well under the 1 MB guard, but the guard fails the build rather than sharding; faceting or a second content type will force that decision.
- **Sibling documents lag the code.** `README.md`, `README_ZH.md` and `docs/PRD.md` still describe the retired four-Source paid pipeline (Firecrawl/Tavily/Exa) and a "realtime" site; only `AGENTS.md`, `GLOSSARY.md`, `docs/releases.md` and this file have been rebuilt.
