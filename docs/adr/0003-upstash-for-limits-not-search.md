# Redis holds coordination state only, never content

**Status:** accepted (2026-11-29)

The deprecated `@vercel/kv` package is replaced by Upstash Redis, and Redis is scoped to three jobs: rate limiting the paid upstream calls, reporting **Source** health, and versioning the cached **Trending Edition**. It is explicitly *not* the store of record for **Digest Issues** or **Reports**, and it is not a search index.

The boundary matters because the repo is the publication: `content/**` is versioned, reviewable and diffable, while Redis is disposable state that may vanish without losing an issue. Any data whose loss would break the archive must not live here.

**Consequences:** Redis being unreachable degrades quality (uncached fetches, no rate limiting) but never loses published content; anything that needs durability goes to `content/**` first.
