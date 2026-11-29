# Reports are triggered by publishing, not by a platform cron

**Status:** accepted (2026-11-29)

`/reports` was permanently empty: the Vercel cron path authenticated with a committed placeholder token in the query string, and the route handler exported only `POST` while Vercel Cron issues `GET`, so no snapshot was ever captured. Rather than repair that path, the **Report** for a day is now created by the **Publish** of that day's **Digest Issue** — one event, one source of truth.

This retires the cron schedule and the query-string secret, keeping only the snapshot endpoint — now reached by the publish workflow with `Authorization: Bearer $CRON_SECRET`, never a token in a URL. The cost is one coupling: a day without a **Digest Issue** has no **Report**. That coupling is the point — the ledger's promises are "one issue per day" and "one report per issue", and they should fail together rather than drift apart.

**Consequences:** retries are re-runs of the publish workflow, not a second trigger path; a day published late gets its report late; nothing can create a **Report** for a day that was never published. Historical backfill would need an explicit exemption, which is why there is none.
