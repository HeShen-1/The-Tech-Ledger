# The Tech Ledger — Product Requirements Document

> **Version:** 1.2.0 | **Date:** 2026-11-29 | **Status:** Current

---

## 1. Executive Summary

**The Tech Ledger** is a daily technology ledger styled as a digital newspaper. Every day it publishes one ranked **Trending Edition** of technology **Signals** from GitHub Trending, Hacker News, engineering blogs, and arXiv, and one curated AI-industry **Digest Issue**. It presents both with a Newsprint editorial aesthetic — sharp geometry, serif typography, high information density, and zero-radius design.

The product is deliberately daily, not real-time: the day is the unit of publication, the archive is browsable by date, and a **Report** for a day is created by that day's **Publish** rather than by a background job.

**Target Audience:** HR recruiters and technical interviewers evaluating full-stack capability, and readers who want one considered technology edition per day.
**Core Value Proposition:** A single URL that demonstrates frontend design taste, backend data engineering, third-party API integration, editorial automation, and production deployment — all in one project.

---

## 2. Problem Statement

Tech recruiters increasingly value candidates who can point to live, deployed projects. However, most portfolio pieces fall into two traps: (1) static, template-looking landing pages that show no engineering depth, or (2) functional but visually generic tools that show no design sensibility. The Tech Ledger solves both — it is a real data pipeline with a distinctive, memorable visual identity, and its public artefact is a dated edition rather than an infinite feed.

---

## 3. Product Goals

| Goal | Measure |
|------|---------|
| Showcase full-stack ability | Live site with static and dynamic rendering, API routes, third-party integrations, caching, and a publish-triggered pipeline |
| Demonstrate design taste | Newsprint aesthetic — instantly recognisable, non-generic |
| Prove production readiness | Deployed on Vercel, security headers, graceful failure, accessibility |
| Be interview-ready | Loads fast, looks intentional, tells a clear story in 10 seconds |
| Publish one edition per day | One Trending Edition and at most one Digest Issue per UTC day; one Report per Publish |

---

## 4. User Stories

- **As a recruiter**, I want to see a live, working website that looks professional, so I know the candidate can build and ship.
- **As a technical interviewer**, I want to see API integration, caching strategy, and clean code architecture, so I can assess engineering maturity.
- **As a curious visitor**, I want to see what moved in technology on a given day, presented in a way that is enjoyable to browse and clearly dated.
- **As a returning reader**, I want the day's edition to be the same edition all day, so that the front page is a publication rather than a slot machine.
- **As an archive reader**, I want to open a past Report and see the Signals and the **Editorial** from that day, so the archive is a record and not a live view.
- **As a digest reader**, I want one curated AI-industry issue per day with a link to each original source, so I can skim and then go deeper.

---

## 5. Features

### 5.1 Shipped

| Feature | Description | Priority |
|---------|-------------|----------|
| **Daily Trending Edition** | One ranked list of Signals per day from GitHub, Hacker News, engineering blogs, and arXiv. The page revalidates at most hourly; a new edition normally arrives with a deploy, not on every request. | P0 |
| **Newsprint Masthead** | Newspaper-style masthead with date stamp, edition metadata, and Signal count | P0 |
| **Signal Cards** | Individual ranked items with category, Source, raw score, and read time | P0 |
| **Source Desk** | Per-Source health from the most recent fetch: status, latency, and count; missing keys report as skipped rather than healthy | P0 |
| **Source Tabs** | Filter the Trending Edition by Source: GitHub, Hacker News, arXiv, Tech Blogs. The default view shows all four. | P0 |
| **Per-Source Half-life** | GitHub 6 h, Hacker News 12 h, blogs 48 h, arXiv 168 h. Each Source is normalised within itself before cross-Source ranking. | P0 |
| **Cross-Source Deduplication** | URLs compared after stripping tracking parameters but keeping meaningful query strings; titles compared with similarity that preserves non-ASCII text | P0 |
| **Stale Fallback** | When every Source fails, the last good Trending Edition is served and flagged Stale; an empty result is never cached | P1 |
| **Medal Ranking** | Gold, silver, and bronze numerals for the top three ranks; the rest are ink-coloured | P1 |
| **Scroll Progress** | Thin progress bar at the top of the page | P1 |
| **Reports Archive** | Calendar of days with stored Snapshots, quick links to the current week and month, and a today's-edition panel | P1 |
| **Daily, Weekly, Monthly Reports** | A Report for a day is created when that day's Digest Issue is Published. Weekly Reports cover the previous ISO week; monthly Reports cover the month that just ended. | P1 |
| **AI Editorial** | DeepSeek `deepseek-v4-flash` writes newspaper-prose Editorials. Daily Editorials summarise the day's Signals and Digest Items; weekly and monthly Editorials synthesise the Editorials beneath them. Regeneration is throttled: the top-3 Signals must change and six hours must pass. | P2 |
| **Daily AI Digest** | One curated Digest Issue per day, each Digest Item with its own reading page and link to the original source | P0 |
| **Digest RSS** | A feed of every Digest Item at `/feed/digest.xml` | P1 |
| **Controlled Topics** | Every new Digest Item carries 1-3 Topic keys from a fixed vocabulary of 12. Topics are reviewed; they are never invented per item. | P1 |
| **Publish Through Review** | A Digest Issue reaches the site only through a PR that passes schema and Topic validation; the PR is squash-merged automatically once CI is green | P0 |
| **City Edition** | The masthead shows a detected city as a newspaper edition label; it is cosmetic and falls back to a default when detection fails | P2 |

The masthead's "LIVE" badge is decorative. It does not indicate streaming data, and no requirement depends on it.

### 5.2 Planned (near-term)

| Feature | Description | Status |
|---------|-------------|--------|
| **Search** | Search over Digest Items and Reports, answered from an index generated at build time (ADR-0002). | Planned |
| **Topic Pages** | Browse the archive by controlled Topic. Depends on adding Topics to the existing archive (ADR-0004) and on a Topic index. | Planned |
| **Public Status Page** | A public page for Source health and pipeline status, beyond the Source Desk and `/api/sources`. | Planned |
| **Rate Limiting** | Capping paid upstream calls (ADR-0003 plans Upstash Redis for this alongside Source health and cache versioning). | Planned |
| **Automated Test Suite** | Unit and end-to-end coverage for the pipelines. No test suite exists today; the gate is type check, lint, and build. | Planned |

### 5.3 Out of Scope

- User accounts or authentication
- Dark mode (Newsprint is light-only by design)
- Real-time or streaming updates: the Trending Edition is a daily artefact
- Email subscriptions (RSS is shipped)
- Admin dashboard
- Live comments, voting, or any social features

---

## 6. Design System: Newsprint

The entire UI follows a single, opinionated design language: **Newsprint**.

### Core Principles
- **Stark Geometry:** Zero border radius everywhere. Sharp 90° corners only.
- **High Information Density:** Tight padding, collapsed grid borders, newspaper column layouts.
- **Typographic Drama:** Playfair Display serif for headlines (up to 9xl), Lora for body, Inter for UI, JetBrains Mono for data.
- **Visible Structure:** Grid lines are celebrated, not hidden. Borders are explicit structural elements.
- **No Soft Shadows:** Flat design. Hover effects use hard offset shadows (`box-shadow: 4px 4px 0 #111`).
- **Paper Texture:** Subtle dot grid pattern on background, line grid overlay on sections.

### Color Palette (Light Only)
| Token | Value | Usage |
|-------|-------|-------|
| Background | `#F9F9F7` | Page background |
| Foreground | `#111111` | All text and primary borders |
| Muted | `#E5E5E0` | Secondary borders, subtle backgrounds |
| Accent | `#CC0000` | Breaking-news badges, CTAs, hover states (use extremely sparingly) |

### Typography
| Role | Font | Weight |
|------|------|--------|
| Headlines (H1-H3) | Playfair Display | 400-900 |
| Body text | Lora | 400, 600 |
| UI (buttons, nav, labels) | Inter | 400-700 |
| Data (stats, dates, code) | JetBrains Mono | 400, 500 |

---

## 7. Data Sources

| Source | Tool | Content | Refresh |
|--------|------|---------|---------|
| GitHub Trending | Firecrawl (scrape) | Repositories trending today | Daily edition cache; refreshed at most hourly and on each deploy |
| Hacker News | Tavily (search) | Front-page technology stories | Daily edition cache; refreshed at most hourly and on each deploy |
| AI Papers | Exa (semantic) | arXiv CS.AI / CS.CL / CS.LG | Daily edition cache; refreshed at most hourly and on each deploy |
| Tech Blogs | Tavily (search) | Engineering posts from nine domains: github.blog, stackoverflow.blog, netflixtechblog.com, blog.cloudflare.com, engineering.linkedin.com, slack.engineering, stripe.com/blog/engineering, engineering.fb.com, blog.rust-lang.org | Daily edition cache; refreshed at most hourly and on each deploy |

**Report creation:** A Report is created by the Publish of a Digest Issue, not by a schedule. There is no platform cron. A day without a Digest Issue has no Report; that coupling is intentional.

**Digest source of truth:** Digest Issues are JSON files in the repository, append-only after publication, validated in CI before merge. The external producer writes markdown; the repository converts, validates, and publishes it.

---

## 8. Non-Functional Requirements

### Performance
- FCP < 1.5 s
- LCP < 2.5 s
- CLS = 0
- Animations at 60 fps (transform/opacity only)
- **Daily cache:** the Trending Edition is cached once per UTC day with a key tied to the date and a TTL that ends at the next UTC midnight. Repeat visits within the day do not re-query the Sources. An empty result is never cached; a failed fetch falls back to the last good edition and is flagged Stale.

### Accessibility
- WCAG 2.1 AA compliant
- All interactive elements keyboard accessible
- Visible focus indicators
- Semantic HTML throughout
- `prefers-reduced-motion` respected
- Touch targets at least 44×44 px

### Security
- All API keys server-side only, never exposed to the client
- Manual refresh is token-protected
- Snapshot creation requires a bearer token in the `Authorization` header; the Snapshot secret is never accepted in a URL
- Security headers: HSTS, X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy
- `.env.local` and all secrets are git-ignored; CI includes a secret scan

### Reliability
- One Source failing must not fail the Trending Edition
- A KV outage degrades the site (no cache, no Report archive) but must not hang a page
- A missing Editorial is shown as not yet generated, never as invented text
- A broken Digest Issue must not reach the deployed site; CI blocks it

### Browser Support
- Chrome, Firefox, Safari (latest 2 versions)
- Mobile Safari, Chrome for Android

---

## 9. Success Criteria

- [x] Site deploys successfully on Vercel
- [x] All four Sources contribute Signals when API keys are configured
- [x] Each day has one Trending Edition and at most one Digest Issue
- [x] A Report is created by a Publish, with no cron dependency
- [x] Broken Digest Issues are blocked by CI before merge
- [x] The archive is browsable by date, week, and month
- [ ] Search is available over Digest Items and Reports (planned)
- [ ] Topic pages are available (planned)
- [ ] A public status page reports Source and pipeline health (planned)
- [ ] An automated test suite covers the pipelines (planned)
- [ ] Lighthouse score ≥ 90 (Performance, Accessibility, Best Practices, SEO)
- [ ] Ready to include as a portfolio link within one session
