# Changelog

All notable changes to The Tech Ledger.

---

## 2026-12-22 — Full 27-Lab Model Releases Census (256), Updated Lab Branding & Bilingual About Page

### Added
- **68 verified Model Releases across all 27 labs (`content/releases/2023.json`–`2026.json`)** — expanded the curated archive from 188 to 256 entries covering all 27 tracked global and Chinese labs (bringing `01.AI` and `Baichuan AI` online for the first time), adding verified official announcements across Zhipu AI (`GLM-4.6V` → `GLM-5.4`, `GLM-Image`), Baidu ERNIE (`ERNIE Bot` → `ERNIE 5.5 Flash`), Tencent Hunyuan (`Hunyuan3D 2.0`, `Hunyuan-TurboS`, `HunyuanImage 3.0`, `HunyuanVideo 1.5`), OpenAI (`o1`, `o3-mini`, `GPT-4.5`, `o4-mini`, `GPT-5.2`), Anthropic (`Claude 2.1`, `3.5 Haiku`, `Sonnet 4`, `Opus 4.1`), Google (`Veo 2`, `Gemini 2.0 Pro`), Meta (`Code Llama`, `Llama 3.3 70B`, `Llama 4 Maverick`), Mistral (`Codestral`, `Pixtral Large`, `Small 3.1`, `Devstral`, `Large 3`), xAI (`Grok-1.5/1.5V`, `4.1`, `4.1 Fast`), Cohere (`Command R`, `Aya Expanse`, `Command A Vision`), Microsoft (`Phi-4-multimodal`), NVIDIA (`Cosmos`), Amazon (`Nova 2`, `Nova 2 Omni`), Alibaba (`Qwen1.5`, `Wan2.1`, `QwQ-32B`, `Qwen2.5-Omni`), DeepSeek (`V3.2`), ByteDance (`Seed 2.0`, `Seedance 2.0`), Kuaishou (`Kling 2.1`, `2.5 Turbo`, `3.0`), MiniMax (`MiniMax-01`, `Speech-02`, `Hailuo 02`), StepFun (`Step 3.5 Flash`), Huawei (`Pangu 5.0`), iFlytek (`Spark V4.0`), and Shanghai AI Lab (`InternLM3`).
- **Bilingual Chinese lab display labels (`lib/releases/schema.ts`, `components/releases-timeline.tsx`)** — added `nameZh` + `getLabLabel()` so the Chinese `/releases` edition shows instantly recognizable lab/brand pairings (`百度 · 文心`, `腾讯 · 混元`, `智谱 · Z.ai`, `阿里 · 通义`, `字节 · Seed`, `快手 · 可灵`, etc.) while keeping stable English `lab` IDs and URLs.
- **Full Chinese editorial `/about` page (`components/pages/about-page.tsx`, `lib/page-copy.ts`)** — localized all six sections of `/about` with natural Chinese broadsheet editorial prose (removing the English drop-cap on CJK), while keeping `/en/about` in English and updating outdated Markets (`Eastmoney` → `Tencent Finance`) and GitHub open-source references on both locales.

### Changed
- **Cloudflare Workers build & deploy speedup (`package.json`, `scripts/generate-content-bundles.mjs`, `app/(zh)/digest/[date]/[n]/page.tsx`, `next.config.mjs`)** — deduplicated private-repo bundle fetches from 3× down to 1× per deploy, emitted compact `JSON.parse` typed bundles for faster TypeScript/OpenNext compilation, switched `/digest/[date]/[n]` to prerender only the latest 7 issues (serving older issues on-demand from the in-memory bundle with `revalidate = 86400` and strict 404s), and removed redundant `outputFileTracingIncludes`.
- **Updated official lab SVG icons (`public/lab-icons/zhipu.svg`, `public/lab-icons/baidu.svg`)** — switched Zhipu AI to its current `Z` (Z.ai) emblem and Baidu to the official ERNIE / Wenxin emblem to match Tencent Hunyuan.

---

## 2026-12-21 — Open-Source Skeleton Split & README Visual Previews

### Added
- **Private digest content repository support (`scripts/generate-content-bundles.mjs`, `lib/digest.ts`, `scripts/publish-digest.sh`)** — builds can pull `content/digest/*.json` from an external private GitHub repo via `DIGEST_CONTENT_REPO` + `DIGEST_CONTENT_TOKEN` (failing loudly on upstream error rather than silently downgrading), while falling back cleanly to local sample issues when unset.
- **README visual previews (`public/screenshots/*.webp`, `README.md`, `README_ZH.md`)** — added four fresh WebP page screenshots (Front Page, Markets, Releases, Reports) and documented private content repo separation.

### Changed
- **Open-source digest skeleton (`content/digest/`)** — trimmed the public repository's `content/digest/` archive down to two consecutive sample issues (`2026-12-19.json`, `2026-12-20.json`) so the public repo stays lean while production (`news.riverkits.com`) builds the full archive from the private content repository.

---

## 2026-12-21 — Crisp Market Ticker, Global Near-Real-Time Markets & Bilingual Live Reports

### Added
- **2026-12 Model Releases backfill (`content/releases/2026.json`)** — added 16 verified December 2026 releases (188 total across 25 labs), including Gemini Helium, GPT-Live-1.2, Muse Glimmer 1.5, Mistral 5 Nano & Flash, Gemini Titanium, DeepSeek-V4.1-Flash-1214, Seed3D 3.0, GPT-6.3 Astra, Qwen4-35B-A3B, MiniMax M4, and Amazon Ergo.
- **OMP-style scrolling lab icon rail & single-scroll Releases timeline (`components/lab-icons.tsx`, `public/lab-icons/*.svg`, `components/releases-timeline.tsx`)** — replaced text-heavy lab filter chips with official multi-color brand SVGs featuring edge fade and center-focal monochrome-to-color bloom; eliminated nested scrolling in favor of a single native page scroll with a sticky docked red-underlined year switcher (`2026` default + `All`, preserving `#slug` deep-links), scroll-driven card fade/reveal motion, unified concise Chinese type badges (`语言/推理/多模态/...`), and wide-screen left-pulled date/lab gutter.
- **Site-wide route-matched loading skeletons (`components/page-skeletons.tsx`, `app/**/loading.tsx`)** — added dedicated newsprint loading skeletons across all ZH/EN routes (Front Page, News, Digest Item, Signals, Releases, Reports, Report Detail, About, API).
- **Global tech & AI Markets coverage (`content/markets.json`, `lib/markets.ts`, `lib/markets/parsers.ts`)** — expanded benchmarks to 7 indices across CN/HK/US (`上证指数`, `深证成指`, `创业板指`, `科创50`, `恒生科技`, `纳斯达克100`, `费城半导体ETF SOXX`) and added 12 global AI core tech stocks (US: `NVDA`, `MSFT`, `GOOGL`, `META`, `AMD`, `TSM`, `AVGO`, `AAPL`; HK: `腾讯控股`, `阿里巴巴`, `小米集团`, `中芯国际`) fetched via Tencent Finance public quotes (`qt.gtimg.cn`), alongside the existing THS A-share AI-chain hot list.
- **Session-aware near-real-time Markets refresh (`lib/markets/session.ts`, `components/use-live-markets.ts`)** — tightened KV cache TTL to 3 minutes while CN/HK/US cash markets are open (30 minutes off-hours), added tab-shared client polling against `/api/markets` (60s open / 5m closed, paused when hidden), and surfaced live market session badges (`A股/港股/美股 交易中/已休市`) plus update timestamps across the ticker, Front Page strip, and `/signals#markets`.

### Fixed
- **Blurry homepage market marquee (`components/market-ticker.tsx`)** — replaced the wide GPU-composited CSS `transform: translateX(-50%)` animation with integer-pixel `scrollLeft` progression at ~34px/s and crisp `font-sans font-semibold` ticker labels so text stays razor-sharp by default (not only on hover), while keeping hover/focus pause and `prefers-reduced-motion` support.
- **Bilingual live report & daily report snapshot fallback (`components/ai-report.tsx`, `components/pages/reports-page.tsx`, `app/(zh)/reports/[date]/page.tsx`)** — passed `locale` into `<AiReport />` so `/reports` renders Chinese editorial copy and `/en/reports` renders English; replaced the dead-end English `"Snapshot captured, editorial not generated yet."` notice on `/reports/[date]` with a localized banner plus the structured snapshot overview; unified residual English UI labels on the Chinese daily report page.
- **Backfill snapshot guard (`.github/workflows/report-on-publish.yml`)** — ensured `push` triggers only call `/api/reports/snapshot` when today's UTC `content/digest/YYYY-MM-DD.json` was actually modified, preventing historical backfill PRs from creating empty-editorial snapshots for today.

---

## 2026-12-21 — Cloudflare Workers Migration (`news.riverkits.com`), Next.js 16 & Workers KV

### Added
- **Cloudflare Workers deployment (`@opennextjs/cloudflare`)** — added `open-next.config.ts` and `wrangler.jsonc` targeting `news.riverkits.com` (`custom_domain: true`) with `nodejs_compat`, static `ASSETS`, and automatic `LEDGER_KV` provisioning for Cloudflare Workers Builds.
- **Native Cloudflare Workers KV store (`lib/kv.ts`)** — replaced `@vercel/kv` with `LEDGER_KV` binding resolution via `getCloudflareContext({ async: true })`, enforcing Cloudflare KV's 60-second minimum `expirationTtl` while preserving UTC hourly keys and local-dev in-memory fallback.
- **Worker content bundles (`scripts/generate-content-bundles.mjs`)** — builds gitignored `lib/generated/` bundles for `content/digest/` and `content/releases/` on `postinstall` / `prebuild` / `cf:build` so dynamic routes (`/news`, `/digest/[date]/[n]`, `/`, `/reports`) read archive content reliably without a runtime filesystem.

### Changed
- **Next.js 16.5 + React 19 + ESLint 10** — upgraded core runtime (`next@16.5.3`, `react@19.3.1`, `eslint@10.17.0`, `eslint.config.mjs`, `proxy.ts`, async `params`/`searchParams`), bringing `npm audit` to 0 vulnerabilities.
- **Custom domain cutover (`https://news.riverkits.com`)** — updated site metadata, RSS feed, sitemap, robots, upstream User-Agent, About/Footer credits, `.env.example`, `AGENTS.md`, and publish workflows (`report-on-publish.yml`, `digest-auto-merge.yml`).
- **Workers KV consistency & clock safety (`lib/reports.ts`)** — replaced `Date.now()` timer polling with a single abort-aware wait (safe under Workers Spectre frozen clocks) and passed in-memory daily/weekly overrides into rollup generation to avoid KV 60s negative-cache loss.

---

## 2026-12-21 — Typography Scheme A, UX Polish, Bilingual Reports & Site-Wide P0/P1 Hardening

### Added
- **Typography Scheme A (宋黑分明)** — paired `Playfair Display` with `Noto Serif SC` (700/900) for headlines, `Lora` with `Noto Sans SC` (400/500) for body/summaries, `Inter` with `Noto Sans SC` for UI, and `JetBrains Mono` (`tabular-nums`) for data/labels via self-hosted `next/font/google`, replacing render-blocking CSS `@import` links.
- **Broadsheet custom dropdowns** (`NewsprintSelect`) on `/news` and `/en/news` for both date and source selectors, with sharp 0px geometry, 4px hard shadow, keyboard navigation, and type-ahead.
- **Connected Model Releases timeline** on `/releases` and `/en/releases`, featuring a continuous vertical spine, year milestone markers, month stamps, scroll-linked progress line, diamond-on-hover nodes, and `#slug` deep-link highlight.
- **Bilingual `/reports` & `/en/reports` chrome** — localized page intro, cards, notices, and interactive UTC month-switcher calendar so `Signals`, `Releases`, and `Reports` share consistent bilingual behavior.
- **SEO & security** — added `app/sitemap.ts`, `app/robots.ts`, `noindex, follow` on `/news?q=`, dynamic `generateMetadata` on report detail pages, `Content-Security-Policy` + `Permissions-Policy` headers, and digest topic badges on `/digest/[date]/[n]`.
- **Multi-agent workflow contract** — updated `AGENTS.md` and added `scripts/dispatch-worker.mjs` for heterogeneous Codex/Gemini worker orchestration and cross-model reviews.

### Changed
- **Navigation & language toggle performance** — added process-local UTC-hourly cache fallback when KV is absent, mtime-cached Digest archive reads, `app/(en)/loading.tsx` skeleton, instant nav/toggle feedback, and removed `framer-motion` from `Nav` and `ScrollProgress`.
- **SearchOverlay keyboard hints** — upgraded footer shortcuts to crisp Lucide vector icons with sharp `<kbd>` keycaps, fixed result count display, ARIA `listbox`/`group` roles, and same-page `/releases` lab-filter clearing on anchor jump.
- **RSS & Search index budgets** — capped `/feed/digest.xml` to the latest 30 issues and tightened search-index excerpt length to 96 chars (~445 KB / 1 MB budget), while `/news` server-side search now ranks against full untruncated summaries.
- **Signals & Markets resilience** — retained all 15 arXiv papers alongside GitHub/HF (45-signal pool), added `markets:last:v1` fallback with explicit `stale` / `partial` flags and `Cache-Control: no-store` on degraded responses, hardened HTML/entity parsers, and persisted factual weekly/monthly rollups before DeepSeek synthesis (25s timeout).

### Fixed
- **Hydration & UTC mismatches** in `Nav` date display, `ReportCalendar`, and `SignalCard`.
- **Broken links & interactive bugs** — `/signals#markets` deep-link tab activation, `/digest/[date]/[n]` back-to-issue `?date=` link, `/reports` weekly/monthly 404 cards (now verified against stored rollups), `LanguageToggle` `#hash` preservation, `ReleasesTimeline` browser Back support (`pushState`), and `SignalList` missing `"all"` tab / 1s switch delay.
- **Newsprint design-law & security fixes** — eliminated red-on-black text in `Footer`/`WireRail`/`SignalList`, enforced `>= 44px` touch targets, fixed double/missing grid borders in `About`/`SourceBreakdown` and shadow clipping in `InsideIndex`, fixed `ProseLinks` protocol-relative URL bypass, removed `GET` from `/api/reports/snapshot`, fixed `kvAvailable()` `"xxx"` false positives, and replaced `console.log` in `lib/startup.ts`.

---

## 2026-11-29 — Front Page v2

A rebuild of the site around a broadsheet **Front Page** built from the day's Digest Issue, with a zero-key signal pipeline, a Markets feed, a curated Model Releases archive, search that includes both content types, and an English mirror of the chrome-heavy pages.

### Added
- **Front Page as today's Digest Issue** — masthead with volume/issue, date and edition; lead story plus 3–4 secondary Digest Items; falls back to the latest issue with an explicit notice when today has none, and renders an honest empty state until the first Publish.
- **The Wire from three zero-key Sources** — GitHub Trending (HTML), arXiv (official export API) and Hugging Face (models API), each with its own adapter, a fixture-tested pure parser, per-Source health, the existing per-Source normalisation and half-life decay, and a `stale` fallback to the last good hourly payload.
- **Markets** — three Eastmoney index quotes plus the THS AI-chain hot list, filtered through a reviewable concept allow-list kept as content. Factual fields only, no vendor commentary, attribution and a not-investment-advice disclaimer in both editions, and graceful degradation (an unhealthy feed hides the strip instead of showing fabricated rows).
- **Market-index ticker** on the Front Page, replacing the retired source-count strip.
- **Inside Index** — an editorial index to News, Signals, Releases, Reports and About.
- **`/signals`** — the complete Wire grouped by Source, with Source tabs and the Markets table.
- **Model Releases dataset** — a curated, validated `content/releases/<year>.json` archive from 2022-11 onward (172 entries through 2026-11), one bilingual note and one official announcement link per release.
- **`/releases`** — a chronological timeline with year anchors and `?lab=` filter chips.
- **Search includes Model Releases** — the build-time index (v2) carries Digest Items and Model Releases; the ⌘K overlay groups results and deep-links releases to `/releases#<slug>`, with a 1 MB build-time size guard. The `/news` inline search stays Digest-only.
- **English mirror** — seven chrome-heavy routes under `/en`, a remembered language toggle, `hreflang` pairs and localized metadata; chrome copy lives in central dictionaries. Content is not translated.
- **Tests** — Node's built-in runner now covers the three Source parsers and market parsers against checked-in fixtures, Wire interleaving, market filtering, the Releases schema/dataset failure paths, the search-index contract, and the bilingual toggle/hreflang mapping. CI runs `npm test`.
- **Decision records** — ADR-0005 (zero-key signal Sources), ADR-0006 (Front Page / archive IA), ADR-0007 (English-chrome i18n), ADR-0008 (curated Model Releases); ADR-0002 amended for Model Releases in the search index.
- **Runbook** — local proxy requirements, the hourly-window freshness model, and the unofficial finance endpoints' risks and fallbacks.

### Changed
- **Front-page cache** — the daily key is replaced by a UTC hourly window (`trending:hourly:v3:…`, `markets:hourly:v1:…`); a failed or empty fetch is never cached.
- **Signal cap** — up to 30 Signals are kept so the complete Wire fits; the Front Page shows ten interleaved across Sources, `/signals` shows the unedited ranking.
- **Navigation** — News / Signals / Releases / Reports / About, logo as home, a search trigger and the GitHub link; the API page moved to the footer.
- **About and API pages** — rewritten for the current stack and the five public endpoints; the three paid API keys are documented as reserved.
- **Markets legal copy** — attribution and disclaimer are `{ zh, en }` objects, and heat units follow the edition (`万/亿` vs `K/M/B`).
- **Search metadata** — the index advertises its version (`?v=2`) so a long-cached payload cannot be read by a mismatched client.
- **One upstream budget, one cold-path gate, one Source order** — the User-Agent, request timeout, AbortController and in-flight dedup now live once (`lib/http.ts`, `lib/single-flight.ts`), and every Wire view derives Source order, names, hosts and half-lives from `lib/sources/definitions.ts`; a new Source starts from that one definition, with a typed fetcher map and a parser as the only other touchpoints.
- **Relative ages follow the edition** — `formatAge` takes the `Locale`: Chinese pages say 刚刚 / N 分钟前 instead of "5m ago".
- **`/news` inline search reads the shared index builder** — it scores `buildDigestSearchItems()`, the same function behind the Digest slice of `/search-index.json`, instead of rebuilding its own slice from the page's already-loaded digests. A test pins the two to be item-for-item identical.
- **Hover transitions** — surfaces that move their hard shadow (Wire rows, Signal cards, Inside Index, Reports quick links) now animate `transform`/`box-shadow` only, not every property through `transition-all`; the About stack links keep the same rule instead of transitioning their background colour.
- **Library imports** — relative imports inside `lib/` carry the `.ts` extension, matching the modules the Node test runner loads directly.
- **Bilingual boundary documented** — the Reports, About and API English prose bodies are recorded in AGENTS.md as an intentional exception; only their chrome and metadata are localized.

### Removed
- **Firecrawl, Tavily and Exa** — no longer called by any code path; their keys stay provisioned as reserved for later evaluation.
- **Hacker News and engineering-blog Sources** — they produced listing pages, aggregators and years-old threads through a general search API.
- **`/status` and `/search` pages** — retired with 301 redirects to `/` and `/news`; search is now an overlay, and Source health lives on `/signals`.
- **Dead components** — the unused report-preview component.
- **Dead key and metric helpers** — `RetiredSourceKey` / `AnySourceKey`, the unused `sourceName()`, and the aggregator's unreachable `scoreLabel()` fallback (parsers always set `RawSignal.metricLabel`, now required).

### Fixed
- **Empty hourly cache** — a failed fetch no longer blanks the Wire until the next hour; the last good payload is served with a stale flag and nothing unhealthy is written to KV.
- **Market rows never fabricated** — a partial or failed Markets fetch hides the module and reports the feed unhealthy rather than showing filler.
- **Search index drift** — index and pages are generated from the same build, and the payload size is a build-time failure instead of a silent regression.
- **Ticker legal line** — the market-index ticker is a Markets surface, so it now carries the attribution and the not-investment-advice disclaimer instead of only the index rows.
- **Localized metadata on Reports, About and API** — the three pages keep their English body copy but no longer serve the same English title and description on both sides of the `/en` mirror.
- **Source Desk counts** — `/reports/[date]` reads the Source run's `SourceStatus.count` instead of recounting the capped Signal list, so a truncated Wire no longer under-reports a Source.
- **Signals Source health** — `/signals` calls `getSourceStatuses()` instead of rebuilding the same statuses from `trending.sources`.
- **Inside Index copy** — its heading and section count come from `lib/page-copy.ts` instead of duplicated literals in the component.
- **Two `SearchGroup` types** — the `/news` grouping type is now `NewsSearchGroup`, so it cannot be confused with the overlay's `SearchGroup`.
- **Static route handlers** — `/search-index.json` and `/feed/digest.xml` declare `runtime = "nodejs"`; AGENTS.md now spells out the `force-static` exception.

---

## 2026-11-29

### Added
- **Publish-triggered Reports** — a Report is now created when a Digest Issue is published. A digest PR merged to main triggers a workflow that calls the snapshot endpoint with a bearer token. The Vercel cron path, which never fired, is gone: one Publish, one Report.
- **Weekly and monthly rollups from stored reports** — a Snapshot on a Monday builds the previous ISO week; a Snapshot on the last day of a month builds the month that just ended. Weekly Editorials synthesise the daily Editorials; monthly Editorials synthesise the weekly ones.
- **Digest publishing through review** — Digest Issues now arrive as a dated branch and a pull request, validated for filename/date agreement, contiguous item numbering, required fields, absolute source URLs, canonical formatting, known Topics, and append-only history. A green CI run squash-merges the PR automatically; a broken issue cannot reach main.
- **Controlled Topics** — a fixed vocabulary of 12 Topic keys. New Digest Items carry 1-3, and validation rejects invented keys before merge.
- **Canonical vocabulary and decision records** — one glossary for Signal, Source, Half-life, Digest Issue, Digest Item, Topic, Trending Edition, Snapshot, Report, Editorial, Publish, and Stale, plus four ADRs covering publish-triggered Reports, build-time search, Redis scope, and the one-time Topics backfill.
- **Agent contract and repository conventions** — a single agent-facing contract with the route table, caching invariants, both data pipelines, design law, verification gate, and automation hazards, plus conventions for issue tracking and domain docs.
- **Vendored engineering skills** — three Vercel skills pinned inside the repository; the remaining workflow skills are documented as user-level installs so a fresh clone is not expected to have them.
- **Real Source health** — per-Source outcome, latency, and count are recorded from the actual fetch and surfaced on the front page. A missing API key reports as skipped rather than healthy, and a timeout is reported as a timeout.
- **Stale fallback** — the last successful Trending Edition is kept without expiry and served with a Stale flag when every Source fails.
- **Deployment metadata** — the masthead carries a city edition label with a safe default.

### Changed
- **Daily edition model** — the front page is now static with hourly revalidation instead of per-request live data, and the metadata no longer claims real-time coverage. A new edition normally arrives with the deploy that follows a Publish.
- **UTC everywhere** — cache keys, TTLs, Report dates, and ISO week and month keys all use UTC; no server-local time enters a key.
- **Per-Source normalisation** — each Source is ranked 0-1 within itself before cross-Source comparison and half-life decay, so GitHub star counts no longer crowd out Hacker News, blogs, and arXiv.
- **Deduplication** — URLs keep meaningful query strings and drop only tracking parameters; title similarity preserves non-ASCII text, so CJK titles no longer collapse into one match. The search also targets Hacker News directly.
- **Signal identity** — ids come from a hash of the full URL, so two repositories can no longer share a React key or DOM id.
- **Source fetch budget** — a single per-request timeout covers the body read, and a Source that hangs can no longer hold the in-flight dedup promise open.
- **Reports archive** — report pages render the stored Snapshot and Editorial. Invalid date, week, and month paths return 404 instead of showing current data under a historical heading, and calendars link only days that actually have a Report.
- **Editorial throttling** — regeneration compares the new top three Signals against the previous Snapshot, read before it is overwritten, so the comparison can actually change.
- **CI** — a digest schema job now validates every issue on every pull request, the dependency audit is explicitly non-blocking, and the secret scan runs again.

### Fixed
- **Empty cache** — an empty fetch result is never cached, so one bad fetch cannot blank the site until midnight.
- **Cached-site blanking** — when every Source fails, the remembered last-good Trending Edition is served with a Stale flag instead of an empty page.
- **Digest validation** — unknown Topics, malformed fields, and edits to already-published issues are rejected before merge.
- **Report authentication** — creating a Snapshot requires a bearer token; the secret is never read from the query string.
- **Report guards** — invalid dates, weeks, and months return 404, and an empty signal set does not create a Snapshot.
- **Secret scan** — Gitleaks had an empty rule set and could never fail; the default rules are restored with an allowlist for documented placeholders.
- **Source Desk** — statuses reflect real fetch runs instead of a hard-coded all-clear.

### Removed
- The Vercel cron entry and the hourly-snapshot path it described; Reports are publish-triggered.
- The five-minute polling toast and its client polling loop.
- Real-time and Vercel KV assumptions from the documentation that no longer match the daily edition model.

---

## 2026-06-22

### Added
- **DeepSeek v4-flash AI summaries** — daily/weekly/monthly editorial reports via `lib/ai-summary.ts`
- **Summary-of-summaries** pipeline — weekly digests synthesize daily AI summaries; monthly digests synthesize weekly AI summaries
- **kvAvailable() guard** — skips all KV operations when KV_URL contains placeholder `xxx`, prevents SSR hangs
- **In-flight request dedup** — `dedupedFetchAllSources()` prevents concurrent cold-cache requests from multiplying API calls
- **Startup validation** — `lib/startup.ts` warns on placeholder tokens
- **Beige Paper** background texture overlaid on body
- **Cardboard Flat** texture on sticky navigation bar
- **DeepSeek AI summaries** — `lib/ai-summary.ts` calls DeepSeek API to generate editorial reports from trending signals
- **Weekly Calendar** component for weekly digest page
- **Clickable calendar dates** — all dates in ReportCalendar now link to daily report pages
- **Today highlight** — current date shown in red (`#CC0000`) in calendar
- **CHANGELOG.md** — this file

### Changed
- **DeepSeek model** — `deepseek-chat` → `deepseek-v4-flash` per official docs
- **API endpoint** — `/v1/chat/completions` → `/chat/completions`
- **Source status** — now derived from cached trending data (no redundant API calls)
- **AI summary throttling** — only regenerates when top 3 signals change + 6h cooldown
- **Weekly/monthly triggers** — Sunday-only for weeklies, month-end-only for monthlies
- **Week labels** — human-readable "June 22–28, 2026" instead of "2026-W26"
- **Nav TRENDING** — links to `/` instead of `#trending`
- **Star emoji** — `★` → `⭐`
- **Env files** — added provider URLs and model documentation
- **Daily cache** — trending data now cached until midnight (was 5-min TTL)
- **Per-source time decay** — GitHub 6h, HN 12h, Blogs 48h, arXiv 168h half-life
- **Reports page** — calendar below shows Today's AI Report (live data fallback when no KV snapshot)
- **Daily report page** — now gracefully handles missing snapshots with live data fallback
- **Weekly/Monthly pages** — show calendar + AI Report; handle missing data gracefully
- **AiReport width** — spans full page width (removed max-w-3xl constraint)
- **About page** — added Nav and Footer
- **API page** — added Nav and Footer
- **Ranking numbers** — medal colors: gold (#D4AF37), silver (#A8A8A8), bronze (#CD7F32)
- **Nav background** — white → Cardboard Flat texture
- **Edition metadata** — moved from Hero to Nav: `Vol. 1 | Date | City Edition`
- **IP-based city** — edition shows detected city via ipapi.co

### Fixed
- **Weekly/monthly page hangs** — removed live data fetching from fallback path
- **KV call hangs** — all KV functions in cache.ts and reports.ts now guarded by kvAvailable()
- **Calendar dates not clickable** — all dates now link to daily report pages
- **Report pages missing Nav/Footer** — added to About and API pages
- **GitHub Trending** — Firecrawl extract schema replaced with markdown parsing (4ms vs 15s timeout)
- **Source Desk counts** — now match Trending tab counts (deduped signals)
- **Trending tabs** — all tabs show count badges; ALL tab removed (count-only above tabs)
- **Plural forms** — "repository" → "repositories", "story" → "stories"
- **Calendar visibility** — non-report dates now visible (darkened from #E5E5E0 to #737373)
- **Source Desk borders** — fixed missing right border on Tech Blogs column

### Data Sources
- **GitHub Trending** via Firecrawl (markdown format, 6h half-life)
- **Hacker News** via Tavily (12h half-life)
- **arXiv Papers** via Exa (168h half-life)
- **Tech Blogs** via Tavily (48h half-life) — 9 domains: github.blog, stackoverflow.blog, netflixtechblog.com, blog.cloudflare.com, engineering.linkedin.com, slack.engineering, stripe.com/blog/engineering, engineering.fb.com, blog.rust-lang.org
