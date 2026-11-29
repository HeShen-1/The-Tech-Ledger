# Search uses a build-time index, not a runtime search service

**Status:** accepted (2026-11-29)

Search over **Digest Items** and **Model Releases** is answered from an index generated during the build out of `content/**`. With fewer than a thousand records — 591 Digest Items and 172 Model Releases today — a runtime search service buys nothing that the build does not already give: the index is produced from the same commit that produces the pages, so it cannot be out of sync, and it adds no network hop, no credentials and no second failure surface. The scope line this record first carried named **Reports**; they were never in the index, and the correction is made here rather than left as a footnote in the code.

The index now carries both kinds. `lib/search.ts` adds every Model Release as a `release` record anchored on its slug, so a result opens `/releases#<slug>` — `/en/releases#<slug>` in the English edition — on the timeline card whose `id` is that slug. The ⌘K overlay groups results into Digest Items and Model Releases and caps each group, so one kind cannot crowd out the other; the `/news` inline search stays Digest-only and is built from `toSearchItems()` alone. The payload carries `SEARCH_INDEX_VERSION = 2` both in the body and in the overlay's `?v=` cache key, so a long-cached response from an older shape cannot be read by a new client.

The trade-off is deliberate: no query-time filtering, and a rebuild is required for new content. Both are already true of every page on the site, since publishing is what deploys.

The byte budget is enforced, not aspirational. `MAX_INDEX_BYTES` is 1 MB and `buildSearchIndex()` throws when the serialized payload exceeds it, so the build fails rather than ship an index that makes the lazy-loaded overlay slow; the payload is about 360 KiB today. The guard exists because the overlay fetches the index only on first open, where an unnoticed doubling would be invisible in the build log and felt only by the reader.

**Consequences:** the index must stay small enough to ship to the browser (about 360 KiB today, hard-capped at 1 MB by the build); the moment record count or faceting requirements outgrow a static index, this decision must be revisited rather than quietly overloaded. Bumping `SEARCH_INDEX_VERSION` is the escape hatch when the record shape changes, not a licence to outgrow the budget.
