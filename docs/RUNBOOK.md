# Runbook

Operational knowledge for this repo: the loops we actually run, and the traps that have
already cost time once. Environment-wide facts (proxy, Node fetch, PowerShell, DSH skills)
live outside the repo — see `.local-notes/MAINTENANCE.md` for where.

## 1. The change loop

Use Node.js 22.x (22.18.0 or newer) and `npm ci` for a clean install.
`npm run check` runs `npx tsc --noEmit`, `npm run lint` (ESLint 10 CLI),
`npm test`, `npm run build` and `npm run test:production` in order.
The unit suite runs without a build. For production regressions alone, run
`npm run build && npm run test:production` to test fresh output locally.

CI runs those checks on pushes to `main` and PRs targeting it. Digest validation
and Gitleaks also block CI. The audit job is advisory. Run `npm run validate:digest`,
`npm run validate:releases`, `npm audit` and `npm audit --omit=dev` separately
to inspect the datasets and dependency reports locally.

```bash
npm run check
git add -A && git commit -m "<type>: <what and why>"
git push git@github.com:HeShen-1/The-Tech-Ledger.git main
```

Push over **SSH**. HTTPS has worked through the proxy lately but has failed before
(`SSL_ERROR_SYSCALL`), and SSH needs no proxy at all.

After pushing, confirm the deployment actually built:

```
MCP: list_deployments → newest meta.githubCommitSha must equal your commit
```

## 2. Local proxy (development only)

The site is zero-key and reads direct public endpoints, but on this machine two things need
the outbound proxy (`127.0.0.1:7890`, 龙猫云; `7897` if that is down):

| Target | Used by | Direct | Via proxy |
|---|---|---|---|
| `huggingface.co` | The Wire's Hugging Face Source (`lib/sources.ts`) | times out | works |
| `fonts.googleapis.com` | the four `@import`s at the top of `app/globals.css` (local browser render) | times out | works |
| `github.com`, `export.arxiv.org` | The Wire's GitHub Trending and arXiv Sources | works | works |
| `dq.10jqka.com.cn`, `push2.eastmoney.com` | Markets | works | works |

- For Node's `fetch`, the optional [environment proxy setting](https://nodejs.org/download/release/v22.21.0/docs/api/cli.html#node_use_env_proxy1)
  requires Node.js 22.21.0 or newer on the 22.x line. The project minimum remains 22.18.0.
  If needed, set `HTTPS_PROXY=http://127.0.0.1:7890` and `NODE_USE_ENV_PROXY=1` before
  starting Node. Include `127.0.0.1` and `localhost` in `NO_PROXY` for local tests.
- The Vercel CLI needs `HTTPS_PROXY`; without it `api.vercel.com` times out.
- A missing Source is never fatal: it records `timeout`/`error` on the Source health panel and
  the other Sources still render. Production needs none of this — Vercel reaches the
  endpoints directly.

## 3. Freshness model

There is **no cron**. Two independent clocks:

1. **The Wire + Markets**: KV keys roll on the UTC hour
   (`trending:hourly:v3:YYYY-MM-DDTHH`, `markets:hourly:v1:YYYY-MM-DDTHH`, TTL to the next
   UTC hour). The first request in a new hour rebuilds from upstream; later requests are
   served from KV. `trending:last:v3` (no expiry) catches a total upstream failure and is
   served with `stale: true`.
2. **Pages**: `/`, `/en`, `/signals`, `/en/signals` revalidate hourly (`revalidate = 3600`
   with `dynamic = "force-static"`). `fetchCache = "force-no-store"` protects KV reads
   during regeneration. Releases and prose pages in both languages are built once per
   build. News renders per request for URL filters. Reports use `dynamic = "force-dynamic"`
   and `fetchCache = "force-no-store"` for current data.

A new Digest Issue arrives by deploy (the digest PR merge), and that deploy recreates the
static pages. Do not add a platform cron; do not shorten the hourly window to fix staleness
— the invariants in `AGENTS.md` are what keep upstream calls bounded.

## 4. Unofficial market endpoints

Markets read **two unofficial public endpoints** with no contract and no key:

| Feed | Endpoint | What we take | Fallback |
|---|---|---|---|
| THS hot list | `dq.10jqka.com.cn/.../hot_list/v1/stock` | name, code, change %, heat, concept tags — filtered by the allow-list in `content/markets.json` | parse failure → no hot rows; feed unhealthy |
| Eastmoney indices | `push2.eastmoney.com/api/qt/ulist.np/get` | three index quotes (price, change, change %) | fewer than three quotes → feed unhealthy |

Rules that keep this honest: hourly cache, factual fields only (never vendor commentary —
`lib/markets/parsers.ts` never reads the `analyse` fields), visible attribution +
"not investment advice" disclaimer in both editions, and **graceful degradation**: an
unhealthy feed hides the strip and ticker and shows "unavailable", never a fabricated row.
A shape change fails `npm test` first (`tests/markets.test.mjs` against
`tests/fixtures/ths-hot-list.json` and `eastmoney-indices.json`), so fix the parser and the
fixture together. Inspect the live payload with `GET /api/markets`; a healthy response has
`healthy: true` and exactly three `indices` entries.

## 5. Publishing a digest (the Linux bot)

```bash
bash scripts/publish-digest.sh <digest.md>
```

It converts to `content/digest/<date>.json`, validates (`scripts/validate-digests.mjs`),
pushes `digest/<date>`, and opens a PR. CI validates schema and Topics; `digest-auto-merge`
squash-merges when green; the merge job then calls `/api/reports/snapshot`.

Set `ISSUE_KEY=<identifier>` (for example `ISSUE_KEY=RIVER-170`) when the run belongs to a
Multica issue: the script prefixes the PR title with it (`RIVER-170 news: digest <date>`), and
Multica auto-links the PR to that issue from the title. Without it the title stays
`news: digest <date>` and the PR has to be linked by hand. A malformed value is warned about
and ignored, never a publish failure.

Rules the producer must honour: `docs/digest-contract.md`. Same-day republish is refused
unless `FORCE_REPUBLISH=1`; the archive is append-only (ADR-0004 is withdrawn).

Model Releases are a different loop: hand-curated content under `content/releases/`, governed
by `docs/releases.md`, checked by `npm run validate:releases` and `npm test`. Never scrape
them into the dataset, and never rename a published slug — it is the entry's anchor and
search target.

## 6. Verify after a deploy

| Check | Expected |
|---|---|
| `/` and `/en` | 200; `/en` carries `hreflang` (`zh-CN`, `en`, `x-default`) and an English canonical |
| `/signals`, `/releases` | 200; `/en/signals`, `/en/releases` mirror them |
| `/search-index.json` | 200; `version: 2`; `items` has both `kind: "digest"` and `kind: "release"`; body well under 1 MB |
| `/api/trending` | `cached: true` after the first request, `signals[]` non-empty, `sources[]` one per Source |
| `/api/markets` | `healthy: true` with three `indices`; `attribution`/`disclaimer` are `{ zh, en }` |
| `/api/reports/dates` | contains today once a digest is published |
| `/api/reports/<date>` | `aiSummary` present; the snapshot response field `editorial` must be `"stored"` |
| `/reports/<bad-date>` | HTTP 404 from `proxy.ts` before rendering |
| Language toggle in both editions | With no preference, inspect the link before clicking. News keeps `date`, `source` and `q` even without JavaScript. Releases adds `lab` after hydration and tracks filter changes. |
| `/status`, `/search` | 301 to `/` and `/news` (query string carried) |
| `/digest/<bad-date>/<n>` | 404 (`dynamicParams = false`) |

## 7. Project pitfalls already paid for

| Symptom | Cause | Fix |
|---|---|---|
| `/api/reports/dates` returns `[]` although Redis has the set | Next's Data Cache caches `@vercel/kv` fetches and **outlives deployments**; the first empty `SMEMBERS` stuck | every KV-reading route/page sets `fetchCache = "force-no-store"` (invariant 7 in `AGENTS.md`) |
| A page renders zero signals although upstream is healthy | a KV-reading static page missing `fetchCache = "force-no-store"`; the empty read got data-cached | add the export and redeploy |
| The build fails with `[search] index is N bytes, over the … budget` | the index grew past `MAX_INDEX_BYTES` (1 MB) | trim excerpts (`EXCERPT_CHARS`/`NOTE_CHARS`), not the budget; bump `SEARCH_INDEX_VERSION` whenever the `SearchItem` shape changes |
| The build fails with `[releases] content/releases/<file>[i] …` | a malformed Model Release entry | fix the entry; rerun `npm run validate:releases` |
| A GitHub Trending Source returns nothing while the page looks fine | upstream HTML changed shape; parser returns `[]` instead of inventing rows | update `lib/sources/parsers.ts` + `tests/fixtures/github-trending.html` together; `npm test` catches it |
| Markets rows appear with strange names or disappear | unofficial endpoint changed shape or returned fewer than three indices | check `GET /api/markets`; parser + fixture, or accept graceful degradation |
| `/reports/2026-99-99` returns 200 with not-found content | `notFound()` runs after streaming starts, so the status stays 200 | `proxy.ts` rejects invalid dates, weeks and months before rendering on Node.js. Valid dates with missing data are handled by the page |
| `npm start` or production tests cannot find a current build | Next.js 16 writes development files to `.next/dev`. Only a production build supplies `.next/BUILD_ID` and the prerender manifest | Run `npm run build` before `npm start` or `npm run test:production` |
| A merged digest never triggers the snapshot | GitHub does not run workflows for `GITHUB_TOKEN`-authored pushes (recursion guard) | `digest-auto-merge.yml` calls the snapshot endpoint itself; `report-on-publish.yml` also has `workflow_dispatch` for repair |
| Editorial missing although the snapshot exists | DeepSeek 200 with `content: ""` and `finish_reason: "length"` — reasoning tokens ate `max_tokens` | budget is 8192 (`DEEPSEEK_MAX_TOKENS`); empty content logs a warning; snapshot returns `editorial` |
| DeepSeek 401 | key rotated or never saved in Vercel | compare `updatedAt` in `filter_project_envs`, not the dashboard's presence |
| DeepSeek 400/404 on the model | the id does not exist for the account | check `GET https://api.deepseek.com/models`; `DEEPSEEK_MODEL` overrides, default `deepseek-flash` |
| A copied language link returns to the current edition | An existing `ledger-lang` preference triggers a 307. Copying or opening a context menu leaves the preference intact | Check the query in a fresh browser context. A regular or middle click with JavaScript updates the preference |
| The language toggle leads nowhere | a new mirrored page has no `/en` counterpart, or `MIRRORED_BASES` was not updated | add the route pair and copy key, then `npm test` (`tests/i18n.test.mjs` pins the mapping both ways) |
| `npm test` fails with `spawn EPERM` | the agent harness sandbox blocks child processes; Node's test runner forks per file | not a repo fault — run it outside the sandbox; the suites themselves pass |
| `npm run build` fails with `spawn EPERM` | same: Next's build workers fork | run the build with the sandbox disabled (the CI runner has no such limitation) |

## 8. Where the other notes live

- `.local-notes/MAINTENANCE.md` — machine-specific (proxy port, DSH MCP bundle, CLI proxy,
  dev/start conflict). Gitignored, never published.
- Global agent notes and the `windows-machine-playbook` skill — outside the repo, user scope.
