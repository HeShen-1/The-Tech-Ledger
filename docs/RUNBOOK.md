# Runbook

Operational knowledge for this repo: the loops we actually run, and the traps that have
already cost time once. Environment-wide facts (proxy, Node fetch, PowerShell, DSH skills)
live outside the repo — see `.local-notes/MAINTENANCE.md` for where.

## 1. The change loop

```bash
npx tsc --noEmit && npm run lint && npm run build   # or: npm run check
git add -A && git commit -m "<type>: <what and why>"
git push git@github.com:HeShen-1/The-Tech-Ledger.git main
```

Push over **SSH**. HTTPS fails on this machine (`SSL_ERROR_SYSCALL`) even through the proxy.

After pushing, confirm the deployment actually built:

```
MCP: list_deployments → newest meta.githubCommitSha must equal your commit
```

## 2. Deploy and redeploy

- A push to `main` deploys production automatically.
- **Changing an environment variable does not redeploy.** The running deployment keeps its
  own env snapshot. Create a new deployment after any env change:

  ```
  MCP: create_deployment { name, project, target: "production",
       gitSource: { type: "github", org, repo, ref: "main", sha } }
  ```

  `vercel redeploy` is **not** sufficient: it inherits the original deployment's env.
- `vercel env pull` returns `[SENSITIVE]` for secret-typed variables. Never treat a pulled
  value as the real secret.
- Deployment-specific URLs sit behind Vercel Authentication; probe the production alias.

## 3. Publishing a digest (the Linux bot)

```bash
bash scripts/publish-digest.sh <digest.md>
```

It converts to `content/digest/<date>.json`, validates (`scripts/validate-digests.mjs`),
pushes `digest/<date>`, and opens a PR. CI validates schema and Topics; `digest-auto-merge`
squash-merges when green; the merge job then calls `/api/reports/snapshot`.

Rules the producer must honour: `docs/digest-contract.md`. Same-day republish is refused
unless `FORCE_REPUBLISH=1`; the archive is append-only (ADR-0004 is withdrawn).

## 4. Verify after a deploy

| Check | Expected |
|---|---|
| `/api/reports/dates` | contains today once a digest is published |
| `/api/reports/<date>` | `aiSummary` present; the snapshot response field `editorial` must be `"stored"` |
| `/api/trending` | `cached: true` after the first request, `sources[]` non-empty |
| `/status` | latest issue date, Redis "已连接", report count matching |
| `/search` | 200; query returns hits |
| `/reports/<bad-date>` | 404 (middleware), not a 200 not-found page |

## 5. Project pitfalls already paid for

| Symptom | Cause | Fix |
|---|---|---|
| `/api/reports/dates` returns `[]` although Redis has the set | Next's Data Cache caches `@vercel/kv` fetches and **outlives deployments**; the first empty `SMEMBERS` stuck | every KV-reading route/page sets `fetchCache = "force-no-store"` (invariant 7 in `AGENTS.md`) |
| `/reports/2026-99-99` returns 200 with not-found content | `notFound()` runs after streaming starts, so the status stays 200 | `middleware.ts` rejects calendar-invalid date/week/month before rendering; data-missing-but-valid dates stay soft 404 |
| A stale `next start` starts returning 500 locally | `next dev` overwrites `.next` (drops `BUILD_ID`), the running production server then serves a half-build | never run `dev` and `start` in one workspace; rebuild before `npm start` |
| A merged digest never triggers the snapshot | GitHub does not run workflows for `GITHUB_TOKEN`-authored pushes (recursion guard) | `digest-auto-merge.yml` calls the snapshot endpoint itself; `report-on-publish.yml` also has `workflow_dispatch` for repair |
| Editorial missing although the snapshot exists | DeepSeek 200 with `content: ""` and `finish_reason: "length"` — reasoning tokens ate `max_tokens` | budget is 8192 (`DEEPSEEK_MAX_TOKENS`); empty content logs a warning; snapshot returns `editorial` |
| DeepSeek 401 | key rotated or never saved in Vercel | compare `updatedAt` in `filter_project_envs`, not the dashboard's presence |
| DeepSeek 400/404 on the model | the id does not exist for the account | check `GET https://api.deepseek.com/models`; `DEEPSEEK_MODEL` overrides, default `deepseek-flash` |

## 6. Where the other notes live

- `.local-notes/MAINTENANCE.md` — machine-specific (proxy port, DSH MCP bundle, CLI proxy,
  dev/start conflict). Gitignored, never published.
- Global agent notes and the `windows-machine-playbook` skill — outside the repo, user scope.
