import fs from "node:fs";
import path from "node:path";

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
  topics?: string[];
}

export interface Digest {
  /** 期数（刊发）日期 YYYY-MM-DD */
  date: string;
  items: DigestItem[];
}

const DIGEST_DIR = path.join(process.cwd(), "content", "digest");

interface DigestArchiveCache {
  mtimeMs: number;
  dates: string[];
  digests: Digest[];
  byDate: Map<string, Digest>;
}

let archiveCache: DigestArchiveCache | null = null;

function readArchive(): DigestArchiveCache {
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
    const digests: Digest[] = [];
    const byDate = new Map<string, Digest>();
    for (const date of dates) {
      try {
        const raw = JSON.parse(
          fs.readFileSync(path.join(DIGEST_DIR, `${date}.json`), "utf8"),
        ) as Digest;
        if (raw && Array.isArray(raw.items) && raw.items.length > 0) {
          digests.push(raw);
          byDate.set(date, raw);
        }
      } catch {
        // skip unreadable issue
      }
    }
    archiveCache = { mtimeMs: stat.mtimeMs, dates, digests, byDate };
    return archiveCache;
  } catch {
    return { mtimeMs: -1, dates: [], digests: [], byDate: new Map() };
  }
}

/** 全部期数日期，新→旧 */
export function getDigestDates(): string[] {
  return [...readArchive().dates];
}

export function getDigest(date: string): Digest | null {
  return readArchive().byDate.get(date) ?? null;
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
