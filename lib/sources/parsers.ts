import type { RawSignal } from "../types.ts";

/**
 * Pure adapters: third-party payload → RawSignal. Every function here is
 * side-effect free so the formats can be unit-tested from checked-in fixtures
 * (`tests/parsers.test.mjs`) without network access or the Next.js runtime.
 *
 * Third-party formats are the brittle part of the pipeline. If a parser stops
 * matching, the Source reports zero items and the Wire falls back instead of
 * inventing rows.
 */

/** Cap each Source before cross-Source ranking. */
export const MAX_ITEMS_PER_SOURCE = 15;

/** HTML/XML entity decoding for titles and descriptions (no DOM in Node/serverless). */
export function decodeEntities(value: string): string {
  return value
    .replace(/&#(x[0-9a-f]+|\d+);/gi, (match, digits: string) => {
      const n = Number(/^x/i.test(digits) ? `0${digits}` : digits);
      return Number.isInteger(n) && n >= 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff)
        ? String.fromCodePoint(n)
        : match;
    })
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");
}

function stripTags(value: string): string {
  return value.replace(/<[^>]*>/g, " ");
}

function collapse(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function clean(value: string): string {
  return collapse(decodeEntities(stripTags(value)));
}

function isoOr(timestamp: string | undefined, fallback: string): string {
  if (!timestamp) return fallback;
  const parsed = new Date(timestamp);
  return Number.isNaN(parsed.getTime()) ? fallback : parsed.toISOString();
}

/* -------------------------------- GitHub --------------------------------- */

const GITHUB_ARTICLE_RE = /<article\b[^>]*\bclass="[^"]*\bBox-row\b[^"]*"[^>]*>[\s\S]*?<\/article>/g;
const GITHUB_REPO_RE = /<h2[^>]*>[\s\S]*?<a[^>]*href="\/([^"/]+)\/([^"/?#]+)"/;
const GITHUB_SUMMARY_RE = /<p class="col-9[^"]*">([\s\S]*?)<\/p>/;
const GITHUB_LANGUAGE_RE = /itemprop="programmingLanguage"[^>]*>([^<]+)</;
const GITHUB_STARS_TODAY_RE = /([\d,]+)\s+stars?\s+today/;

/**
 * github.com/trending is server-rendered HTML with no JSON or RSS equivalent.
 * One `<article class="Box-row">` per repository: repo link in the `<h2>`,
 * description in the first `col-9` paragraph, language in `itemprop`, and
 * stars gained today in the trailing metric line.
 *
 * Trending has no per-repo timestamp, so the fetch time becomes the timestamp
 * (half-life decay therefore starts at 1 for every repository).
 */
export function parseGitHubTrending(
  html: string,
  fetchedAt: string = new Date().toISOString(),
): RawSignal[] {
  const articles = html.match(GITHUB_ARTICLE_RE) ?? [];
  const signals: RawSignal[] = [];

  for (const article of articles) {
    const repo = article.match(GITHUB_REPO_RE);
    if (!repo) continue;
    const owner = decodeEntities(repo[1]);
    const name = decodeEntities(repo[2]);
    const summary = article.match(GITHUB_SUMMARY_RE);
    const language = article.match(GITHUB_LANGUAGE_RE);
    const stars = article.match(GITHUB_STARS_TODAY_RE);
    const starsToday = stars ? Number(stars[1].replace(/,/g, "")) : 0;

    signals.push({
      title: `${owner}/${name}`,
      url: `https://github.com/${owner}/${name}`,
      source: "github",
      score: starsToday,
      metricLabel:
        starsToday > 0
          ? `${starsToday.toLocaleString("en-US")} ${starsToday === 1 ? "star" : "stars"} today`
          : "trending today",
      summary: summary ? clean(summary[1]) : undefined,
      timestamp: fetchedAt,
      category: language ? clean(language[1]) : "Unknown",
    });

    if (signals.length >= MAX_ITEMS_PER_SOURCE) break;
  }

  return signals;
}

/* --------------------------------- arXiv --------------------------------- */

const ARXIV_ENTRY_RE = /<entry>[\s\S]*?<\/entry>/g;
const ARXIV_TITLE_RE = /<title>([\s\S]*?)<\/title>/;
const ARXIV_ID_RE = /<id>([\s\S]*?)<\/id>/;
const ARXIV_SUMMARY_RE = /<summary>([\s\S]*?)<\/summary>/;
const ARXIV_PUBLISHED_RE = /<published>([\s\S]*?)<\/published>/;
const ARXIV_PRIMARY_RE = /<arxiv:primary_category[^>]*term="([^"]+)"/;

/**
 * arXiv's official export API returns Atom XML, newest first when queried with
 * `sortBy=submittedDate`. It exposes no popularity metric, so the within-Source
 * metric is the submission rank: #1 is the newest paper in the feed.
 */
export function parseArxivFeed(
  xml: string,
  fetchedAt: string = new Date().toISOString(),
): RawSignal[] {
  const entries = xml.match(ARXIV_ENTRY_RE) ?? [];
  const signals: RawSignal[] = [];

  for (let index = 0; index < entries.length; index++) {
    if (signals.length >= MAX_ITEMS_PER_SOURCE) break;
    const entry = entries[index];
    const title = entry.match(ARXIV_TITLE_RE);
    const id = entry.match(ARXIV_ID_RE);
    if (!title || !id) continue;

    // <id>http://arxiv.org/abs/2611.34942v1</id> → the versionless abstract page.
    const idMatch = decodeEntities(collapse(id[1])).match(
      /^https?:\/\/arxiv\.org\/(abs|pdf)\/([^/]+?)(?:v\d+)?$/,
    );
    if (!idMatch) continue;
    const url = `https://arxiv.org/${idMatch[1]}/${idMatch[2]}`;

    const summary = entry.match(ARXIV_SUMMARY_RE);
    const published = entry.match(ARXIV_PUBLISHED_RE);
    const primary = entry.match(ARXIV_PRIMARY_RE);

    signals.push({
      title: clean(title[1]),
      url,
      source: "arxiv",
      score: Math.max(1, entries.length - index),
      metricLabel: `#${signals.length + 1} newest`,
      summary: summary ? clean(summary[1]).slice(0, 600) : undefined,
      timestamp: isoOr(published?.[1]?.trim(), fetchedAt),
      category: primary ? collapse(decodeEntities(primary[1])) : "arXiv",
    });
  }

  return signals;
}

/* ------------------------------ Hugging Face ------------------------------ */

interface HuggingFaceModelPayload {
  id?: unknown;
  modelId?: unknown;
  likes?: unknown;
  downloads?: unknown;
  trendingScore?: unknown;
  pipeline_tag?: unknown;
  library_name?: unknown;
  createdAt?: unknown;
  lastModified?: unknown;
  private?: unknown;
}

function finiteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function optionalString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function formatNumber(value: number): string {
  return Number.isInteger(value)
    ? value.toLocaleString("en-US")
    : value.toLocaleString("en-US", { maximumFractionDigits: 1 });
}

/**
 * huggingface.co/api/models returns a JSON array when sorted by
 * `trendingScore`. The comparable metric is `trendingScore` (falling back to
 * `likes`); downloads/likes become the factual one-line summary.
 *
 * `trendingScore` is already a recency-weighted metric, so the timestamp is the
 * fetch time: using `lastModified` here would double-penalise popular but older
 * models and push them out of the Wire entirely.
 */
export function parseHuggingFaceModels(
  payload: unknown,
  fetchedAt: string = new Date().toISOString(),
): RawSignal[] {
  const models: unknown[] = Array.isArray(payload)
    ? payload
    : payload &&
        typeof payload === "object" &&
        Array.isArray((payload as { models?: unknown }).models)
      ? ((payload as { models: unknown[] }).models)
      : [];

  const signals: RawSignal[] = [];

  for (const model of models) {
    if (signals.length >= MAX_ITEMS_PER_SOURCE) break;
    if (!model || typeof model !== "object") continue;
    const record = model as HuggingFaceModelPayload;
    if (record.private === true) continue;

    const id = optionalString(record.id) ?? optionalString(record.modelId);
    if (!id) continue;

    const trending = finiteNumber(record.trendingScore);
    const likes = finiteNumber(record.likes);
    const downloads = finiteNumber(record.downloads);
    const score = trending ?? likes ?? 0;
    const pipeline = optionalString(record.pipeline_tag);
    const library = optionalString(record.library_name);

    const facts = [
      pipeline ? pipeline.replace(/-/g, " ") : null,
      downloads !== null ? `${formatNumber(downloads)} downloads / 30d` : null,
      likes !== null ? `${formatNumber(likes)} likes` : null,
    ].filter((fact): fact is string => Boolean(fact));

    signals.push({
      title: id,
      url: `https://huggingface.co/${id}`,
      source: "huggingface",
      score,
      metricLabel: `${formatNumber(score)} trending`,
      summary: facts.length > 0 ? facts.join(" · ") : undefined,
      timestamp: fetchedAt,
      category: pipeline ?? library ?? "Model",
    });
  }

  return signals;
}
