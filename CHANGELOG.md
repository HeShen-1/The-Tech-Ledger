# Changelog

All notable changes to The Tech Ledger.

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
