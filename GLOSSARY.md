# The Tech Ledger

A daily technology ledger: one ranked trending edition and one curated AI-industry digest per day, presented as a print broadsheet. Everything is organised by day — nothing is "live".

## Language

### Editions

**Digest Issue**:
One day's curated AI-industry news, published at most once per day.
_Avoid_: daily, newsletter, digest report, 日报

**Digest Item**:
One news entry inside a **Digest Issue**, numbered from 1 within that issue.
_Avoid_: article, post, story

**Trending Edition**:
The ranked list of **Signals** for one day — the front page.
_Avoid_: feed, homepage, stream

**Snapshot**:
The stored copy of a day's **Trending Edition**, kept so that day's **Report** stays readable later.
_Avoid_: cache (a Snapshot is durable content, not a performance cache)

**Report**:
The page for one day, built from that day's **Snapshot**, its **Digest Issue**, and its **Editorial**.

**Editorial**:
The AI-written prose commentary attached to a **Report**.
_Avoid_: summary, article, AI 报告

**Publish**:
The moment a **Digest Issue** becomes public. A **Publish** is the only thing that creates a new **Report**.
_Avoid_: upload, deploy, push

### Signals

**Signal**:
One ranked item in a **Trending Edition**, surfaced from a single **Source**.
_Avoid_: post, result, item

**Source**:
One of the four upstreams the ledger watches: GitHub Trending, Hacker News, engineering blogs, arXiv.
_Avoid_: provider, feed, channel

**Half-life**:
The per-**Source** weighting that decides how fast a **Signal** loses rank as it ages. A short half-life means that **Source**'s news goes stale quickly.
_Avoid_: decay rate, freshness (freshness is the input; half-life is the policy)

**Topic**:
A category drawn from a fixed, reviewable vocabulary and assigned to a **Digest Item**. Topics are chosen, never invented per item.
_Avoid_: tag, keyword, category, label

**Stale**:
A response flag meaning the data shown is not today's fetch but the last good one, because the current fetch failed.
_Avoid_: fallback, empty state
