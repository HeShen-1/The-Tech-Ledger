import fs from "node:fs";
import path from "node:path";
import { DIGEST_BUNDLE, DIGEST_BUNDLE_SOURCE } from "./generated/digests-bundle.ts";

export interface DigestItem {
  /** 期内序号，从 1 开始 */
  n: number;
  title: string;
  /** 原文发布日期 YYYY-MM-DD */
  date: string;
  summary: string;
  sourceName: string;
  sourceUrl: string;
  /** 受控词汇表里的 Topic key，见 content/topics.json（旧期数可能没有） */
  topics?: readonly string[];
}

export interface Digest {
  /** 期数（刊发）日期 YYYY-MM-DD */
  date: string;
  items: DigestItem[];
  editorial?: string;
}

const DIGEST_DIR = path.join(process.cwd(), "content", "digest");

interface DigestArchive {
  dates: string[];
  digests: readonly Digest[];
  byDate: Map<string, Digest>;
}

let archiveCache: (DigestArchive & { mtimeMs: number }) | null = null;

// Workers have no content directory. Keep the public mutable items array type.
const bundledDigests: readonly Digest[] = DIGEST_BUNDLE.map((issue) => ({
  ...issue,
  items: [...issue.items],
}));
const bundledArchive: DigestArchive = {
  dates: bundledDigests.map((issue) => issue.date),
  digests: bundledDigests,
  byDate: new Map(bundledDigests.map((issue) => [issue.date, issue])),
};

const USE_EXTERNAL_BUNDLE: boolean = (DIGEST_BUNDLE_SOURCE as string) === "external";

function readIssue(date: string): Digest | null {
  if (USE_EXTERNAL_BUNDLE) {
    return bundledArchive.byDate.get(date) ?? null;
  }
  let text: string;
  try {
    text = fs.readFileSync(path.join(DIGEST_DIR, `${date}.json`), "utf8");
  } catch {
    return bundledArchive.byDate.get(date) ?? null;
  }
  if (!text) return bundledArchive.byDate.get(date) ?? null;
  try {
    const raw = JSON.parse(text) as Digest;
    return Array.isArray(raw?.items) && raw.items.length > 0 ? raw : null;
  } catch {
    return null;
  }
}

function readArchive(): DigestArchive {
  if (USE_EXTERNAL_BUNDLE) {
    return bundledArchive;
  }
  try {
    const stat = fs.statSync(DIGEST_DIR);
    if (archiveCache && archiveCache.mtimeMs === stat.mtimeMs) {
      return archiveCache;
    }
    const dates = fs
      .readdirSync(DIGEST_DIR)
      .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
      .map((f) => f.replace(/\.json$/, ""))
      .sort()
      .reverse();
    if (!dates.length) return bundledArchive;
    const digests: Digest[] = [];
    const byDate = new Map<string, Digest>();
    for (const date of dates) {
      const issue = readIssue(date);
      if (issue) {
        digests.push(issue);
        byDate.set(date, issue);
      }
    }
    archiveCache = { mtimeMs: stat.mtimeMs, dates, digests, byDate };
    return archiveCache;
  } catch {
    return bundledArchive;
  }
}

/** 全部期数日期，新→旧 */
export function getDigestDates(): string[] {
  return [...readArchive().dates];
}

export function getDigestEditorialDates(): string[] {
  return readArchive().digests.filter((issue) => issue.editorial?.trim()).map((issue) => issue.date);
}

export function getDigest(date: string): Digest | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  if (USE_EXTERNAL_BUNDLE) {
    return bundledArchive.byDate.get(date) ?? null;
  }
  if (archiveCache) {
    try {
      if (archiveCache.mtimeMs === fs.statSync(DIGEST_DIR).mtimeMs) {
        return archiveCache.byDate.get(date) ?? null;
      }
    } catch {
      return bundledArchive.byDate.get(date) ?? null;
    }
  }
  return readIssue(date);
}

export function getAllDigests(): Digest[] {
  return [...readArchive().digests];
}

export function getDigestItem(date: string, n: number): DigestItem | null {
  const digest = getDigest(date);
  if (!digest) return null;
  return digest.items.find((it) => it.n === n) ?? null;
}

export function digestItemHref(date: string, n: number): string {
  return `/digest/${date}/${n}`;
}
