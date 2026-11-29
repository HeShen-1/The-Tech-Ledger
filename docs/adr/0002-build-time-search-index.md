# Search uses a build-time index, not a runtime search service

**Status:** accepted (2026-11-29)

Search over **Digest Items** and **Reports** is answered from an index generated during the build out of `content/**`. With fewer than a thousand items growing by single digits per day, a runtime search service buys nothing that the build does not already give: the index is produced from the same commit that produces the pages, so it cannot be out of sync, and it adds no network hop, no credentials and no second failure surface.

The trade-off is deliberate: no query-time filtering, and a rebuild is required for new content. Both are already true of every page on the site, since publishing is what deploys.

**Consequences:** the index must stay small enough to ship to the browser (currently well under 1 MB); the moment item count or faceting requirements outgrow a static index, this decision must be revisited rather than quietly overloaded.
