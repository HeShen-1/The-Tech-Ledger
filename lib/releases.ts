import fs from "node:fs";
import path from "node:path";
import { RELEASES_BUNDLE } from "./generated/releases-bundle.ts";
import {
  assertUniqueSlugs,
  compareReleasesDesc,
  countReleasesByLab,
  groupReleasesByYear,
  releaseYear,
  validateReleaseEntries,
  type ReleaseEntry,
  type ReleaseYearGroup,
} from "./releases/schema.ts";

/**
 * The Model Releases reader.
 *
 * `content/releases/<year>.json` is the source of truth. Validation runs here, at
 * load time, so a malformed entry fails the build instead of degrading the page.
 * The merged dataset is cached per process: the files only change with a deploy,
 * and the Releases page is statically rendered from it.
 *
 * Server-only (`node:fs`). Client components must import `lib/releases/schema`.
 */

const RELEASE_DIR = path.join(process.cwd(), "content", "releases");
const YEAR_FILE_RE = /^(\d{4})\.json$/;

let cache: readonly ReleaseEntry[] | null = null;

function readJson(file: string): unknown {
  const source = `content/releases/${file}`;
  let text: string;
  try {
    text = fs.readFileSync(path.join(RELEASE_DIR, file), "utf8");
  } catch (error) {
    throw new Error(`[releases] ${source}: cannot be read — ${(error as Error).message}`);
  }
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    throw new Error(`[releases] ${source}: invalid JSON — ${(error as Error).message}`);
  }
}

/** The dataset files on disk, oldest year first; empty when the archive is absent. */
export function releaseFiles(): string[] {
  let names: string[];
  try {
    names = fs.readdirSync(RELEASE_DIR);
  } catch {
    return [];
  }
  return names
    .filter((name) => YEAR_FILE_RE.test(name))
    .sort((a, b) => a.localeCompare(b));
}

/**
 * Read and validate every dataset file, then merge them newest-first.
 * Throws on the first malformed entry, duplicate slug or year/date mismatch.
 */
export function loadReleases(): readonly ReleaseEntry[] {
  const files = releaseFiles();
  if (!files.length) {
    return validateReleaseEntries(RELEASES_BUNDLE, "releases-bundle").sort(compareReleasesDesc);
  }

  const merged: ReleaseEntry[] = [];
  for (const file of files) {
    const year = Number(YEAR_FILE_RE.exec(file)?.[1]);
    const entries = validateReleaseEntries(readJson(file), `content/releases/${file}`);
    entries.forEach((entry, index) => {
      if (releaseYear(entry.date) !== year) {
        throw new Error(
          `[releases] content/releases/${file}[${index}] (${entry.slug}): date ${entry.date} belongs in content/releases/${releaseYear(entry.date)}.json`,
        );
      }
    });
    merged.push(...entries);
  }

  assertUniqueSlugs(merged);
  return merged.sort(compareReleasesDesc);
}

/** The merged, validated dataset, newest-first. Cached for the process lifetime. */
export function getReleases(): readonly ReleaseEntry[] {
  if (cache === null) cache = Object.freeze(loadReleases());
  return cache;
}

/** Year sections for the timeline, newest year first. */
export function getReleaseYears(): ReleaseYearGroup[] {
  return groupReleasesByYear(getReleases());
}

export interface ReleaseStats {
  readonly total: number;
  readonly years: number;
  readonly labs: number;
  readonly earliest: string;
  readonly latest: string;
  readonly openWeights: number;
}

export function getReleaseStats(entries: readonly ReleaseEntry[] = getReleases()): ReleaseStats {
  if (entries.length === 0) {
    return { total: 0, years: 0, labs: 0, earliest: "", latest: "", openWeights: 0 };
  }
  const sorted = [...entries].sort(compareReleasesDesc);
  return {
    total: entries.length,
    years: new Set(entries.map((entry) => releaseYear(entry.date))).size,
    labs: countReleasesByLab(entries).length,
    earliest: sorted[sorted.length - 1].date,
    latest: sorted[0].date,
    openWeights: entries.filter((entry) => entry.openWeights).length,
  };
}
