# One sanctioned rewrite of published issues, to add Topics

**Status:** withdrawn (2026-11-29) — the backfill was cancelled before it ran; the archive stays untouched.

Adding **Topics** to the archive requires editing all 72 already-published **Digest Issues**, which contradicts the append-only rule the ledger otherwise enforces. The rewrite is allowed exactly once, under three constraints: it is a single reviewed PR; it adds the `topics` field and changes nothing else; and CI proves the second constraint by comparing every existing field against the previous revision byte-for-byte.

Without this, topic navigation would only ever work for future issues, which makes the feature nearly useless on a 72-issue archive. With it, the archive gains one uniform schema and the exception is documented rather than discovered later in the git history.

**Consequences:** this is the only sanctioned rewrite. Any future need to change past issues structurally must use a side table keyed by date instead of editing the issues themselves. The backfill is also the reason the contract file lists `topics` as required rather than optional.
