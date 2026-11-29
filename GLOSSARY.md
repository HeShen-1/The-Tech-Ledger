# The Tech Ledger

A daily technology ledger: one broadsheet **Front Page** built from the day's **Digest Issue**, **The Wire** of ranked **Signals**, **Markets** context, a curated **Model Releases** archive, and one editorial **Report** per **Publish**. Everything is organised by day — nothing is "live".

## Language

### Editions

**Front Page**:
The homepage: a masthead, the day's lead and secondary **Digest Items**, **The Wire**, **Markets**, and the Inside Index. When today has no **Digest Issue** it falls back to the latest issue and says so; it is never a placeholder.
_Avoid_: homepage, feed, Trending Edition

**Digest Issue**:
One day's curated AI-industry news, published at most once per day.
_Avoid_: daily, newsletter, digest report, 日报

**Digest Item**:
One news entry inside a **Digest Issue**, numbered from 1 within that issue.
_Avoid_: article, post, story

**The Wire**:
The ranked **Signals** rail. The **Front Page** shows the first ten, interleaved across **Sources**; `/signals` shows the complete, globally ranked list grouped by **Source**.
_Avoid_: feed, stream, trending list

**Snapshot**:
The stored copy of a day's ranked **Signals**, kept so that day's **Report** stays readable later.
_Avoid_: cache (a Snapshot is durable content, not a performance cache)

**Report**:
The page for one day, built from that day's **Snapshot**, its **Digest Issue**, and its **Editorial**.

**Editorial**:
The AI-written prose commentary attached to a **Report**.
_Avoid_: summary, article, AI 报告

**Publish**:
The moment a **Digest Issue** becomes public. A **Publish** is the only thing that creates a new **Report**.
_Avoid_: upload, deploy, push

### Signals and Markets

**Signal**:
One ranked item in **The Wire**, surfaced from a single **Source**.
_Avoid_: post, result, item

**Source**:
One of the three public, zero-key platforms **The Wire** reads directly: GitHub Trending, arXiv, Hugging Face. Hacker News and engineering blogs are no longer Sources.
_Avoid_: provider, feed, channel

**Half-life**:
The per-**Source** weighting that decides how fast a **Signal** loses rank as it ages. A short half-life means that **Source**'s news goes stale quickly.
_Avoid_: decay rate, freshness (freshness is the input; half-life is the policy)

**Market Entry**:
One AI-chain market row in **Markets** — an index quote or a hot name. It carries factual fields only (name, code, change, heat, concept tags) and is never ranked with **Signals**.
_Avoid_: signal, ticker item, quote

**Stale**:
A response flag meaning the data shown is not this hour's fetch but the last good one, because the current fetch failed.
_Avoid_: fallback, empty state

**Topic**:
A category drawn from a fixed, reviewable vocabulary and assigned to a **Digest Item**. Topics are chosen, never invented per item.
_Avoid_: tag, keyword, category, label

### The archive

**Model Release**:
One dated release event in the curated Releases archive: a model, its lab, its type, whether the weights are open, and a link to the lab's own announcement. Each is checked in as content and validated at build time; it is never scraped.
_Avoid_: model card, launch, announcement (the announcement is the *source* of a Model Release, not the entry)

## Retired terms

**Trending Edition** is retired. The ranked-signals idea lives on as **The Wire**; the page that used to be called the Trending Edition is now the **Front Page**, built from the Digest Issue.
