import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import {
  RELEASE_TYPES,
  assertUniqueSlugs,
  compareReleasesDesc,
  countReleasesByLab,
  filterReleasesByLab,
  getLab,
  groupReleasesByYear,
  isLabId,
  releaseYear,
  validateReleaseEntries,
} from "../lib/releases/schema.ts";
import { getReleaseStats, getReleases, loadReleases } from "../lib/releases.ts";

/**
 * Model Releases dataset tests.
 *
 * The build already refuses a malformed entry (the reader validates at load), so
 * the highest-value assertions here are the ones a build cannot see: the checked-in
 * dataset's shape across files, and the failure paths proving that a bad entry
 * really does fail loudly instead of being dropped.
 */

const DATASET_DIR = new URL("../content/releases/", import.meta.url);
const DATASET_FILES = readdirSync(DATASET_DIR)
  .filter((name) => /^\d{4}\.json$/.test(name))
  .sort();

const readEntries = (file) =>
  validateReleaseEntries(
    JSON.parse(readFileSync(new URL(file, DATASET_DIR), "utf8")),
    file,
  );

/** A minimal entry that satisfies every rule, for mutation in the failure tests. */
const validEntry = () => ({
  slug: "2023-03-14-openai-gpt-4",
  date: "2023-03-14",
  lab: "openai",
  model: "GPT-4",
  type: "multimodal",
  openWeights: false,
  officialUrl: "https://openai.com/index/gpt-4-research/",
  note: {
    zh: "首个同时接受文字与图像输入的大模型。",
    en: "The first model to accept both text and image input.",
  },
});

test("every checked-in dataset file validates and holds its own year", () => {
  assert.ok(DATASET_FILES.length > 0, "content/releases holds at least one year file");

  for (const file of DATASET_FILES) {
    const entries = readEntries(file);
    assert.ok(entries.length > 0, `${file} has no entries`);
    const year = Number(file.slice(0, 4));
    for (const entry of entries) {
      assert.equal(releaseYear(entry.date), year, `${entry.slug} must live in ${file}`);
    }
  }
});

test("slugs are unique across the whole archive and ids stay stable", () => {
  const all = DATASET_FILES.flatMap(readEntries);
  assertUniqueSlugs(all);

  for (const entry of all) {
    assert.match(entry.slug, /^\d{4}-\d{2}-\d{2}-[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.ok(entry.slug.startsWith(`${entry.date}-${entry.lab}`), `${entry.slug} names date and lab`);
  }
});

test("the reader merges files newest-first and the metadata agrees", () => {
  const entries = loadReleases();
  assert.ok(entries.length > 0);

  for (let i = 1; i < entries.length; i += 1) {
    assert.ok(
      compareReleasesDesc(entries[i - 1], entries[i]) <= 0,
      `${entries[i - 1].slug} should sort at or above ${entries[i].slug}`,
    );
  }

  const stats = getReleaseStats(entries);
  assert.equal(stats.total, entries.length);
  assert.equal(stats.earliest, entries[entries.length - 1].date);
  assert.equal(stats.latest, entries[0].date);
  assert.equal(stats.openWeights, entries.filter((entry) => entry.openWeights).length);
  assert.equal(stats.years, new Set(entries.map((entry) => releaseYear(entry.date))).size);

  assert.equal(getReleases(), getReleases(), "the dataset is cached per process");
});

test("the seed covers 2022-11 → 2023-12 across global and Chinese labs", () => {
  const seed = loadReleases().filter((entry) => releaseYear(entry.date) <= 2023);
  assert.ok(seed.length >= 20, `seed needs at least 20 entries (got ${seed.length})`);

  const dates = seed.map((entry) => entry.date).sort();
  assert.ok(dates[0] >= "2022-11-01" && dates[0] <= "2022-12-31", "the archive opens in Nov-Dec 2022");
  assert.ok(dates[dates.length - 1] >= "2023-10-01", "seed reaches late 2023");

  const regions = new Set(seed.map((entry) => getLab(entry.lab)?.region));
  assert.ok(regions.has("global"), "seed includes global labs");
  assert.ok(regions.has("china"), "seed includes Chinese labs");
  assert.ok(
    seed.filter((entry) => getLab(entry.lab)?.region === "china").length >= 8,
    "seed carries a real Chinese-lab contingent",
  );

  assert.ok(
    seed.some((entry) => entry.openWeights) && seed.some((entry) => !entry.openWeights),
    "seed covers both open-weights and closed releases",
  );
});

test("every entry carries a bilingual note, a known lab and a known type", () => {
  for (const entry of loadReleases()) {
    assert.ok(isLabId(entry.lab));
    assert.ok(RELEASE_TYPES.includes(entry.type));
    assert.match(entry.note.zh, /[\u4e00-\u9fff]/);
    assert.doesNotMatch(entry.note.en, /[\u4e00-\u9fff]/);
    assert.ok(entry.note.zh.length >= 12 && entry.note.zh.length <= 180);
    assert.ok(entry.note.en.length >= 12 && entry.note.en.length <= 180);
    if (entry.parameters !== undefined) {
      assert.match(entry.parameters, /^\d/);
      assert.match(entry.parameters, /[BM]\b/i);
    }
  }
});

test("no official link is a search page or an aggregator", () => {
  for (const entry of loadReleases()) {
    const url = new URL(entry.officialUrl);
    assert.match(url.protocol, /^https?:$/);
    assert.doesNotMatch(url.pathname, /(^|\/)(search|query|results)(\/|$)/i);
    assert.doesNotMatch(url.search, /(^|&)(q|q_?text|query|keyword)=/i);
    for (const blocked of ["google.com", "bing.com", "wikipedia.org", "huggingface.co", "github.com"]) {
      assert.ok(
        !(url.hostname === blocked || url.hostname.endsWith(`.${blocked}`)),
        `${entry.slug} must not point at ${blocked}`,
      );
    }
  }
});

test("the backfill covers 2024-01 → 2026-11 and the whole archive holds 150–250 entries", () => {
  const entries = loadReleases();
  assert.ok(
    entries.length >= 150 && entries.length <= 250,
    `the full dataset must hold 150–250 entries (got ${entries.length})`,
  );

  const years = new Set(entries.map((entry) => releaseYear(entry.date)));
  for (const year of [2022, 2023, 2024, 2025, 2026]) {
    assert.ok(years.has(year), `the archive covers ${year}`);
  }

  const backfill = entries.filter((entry) => entry.date >= "2024-01-01");
  assert.ok(
    backfill.length >= 120,
    `the 2024–2026 backfill carries the bulk of the archive (got ${backfill.length})`,
  );
  assert.ok(backfill[0].date >= "2026-10-01", "the backfill reaches the latest recorded month");
  assert.ok(
    entries.every((entry) => entry.date <= "2026-11-30"),
    "no entry is dated past the declared end of the archive",
  );

  const labs = new Set(entries.map((entry) => entry.lab));
  assert.ok(labs.size >= 24, `the archive covers at least 24 labs (got ${labs.size})`);
  const regions = new Set([...labs].map((id) => getLab(id)?.region));
  assert.ok(regions.has("global"), "the backfill keeps global labs");
  assert.ok(regions.has("china"), "the backfill keeps Chinese labs");
});

test("grouping and filtering helpers preserve order and never mutate", () => {
  const entries = loadReleases();
  const groups = groupReleasesByYear(entries);
  assert.ok(groups.length > 0);

  for (const group of groups) {
    assert.ok(group.entries.length > 0);
    for (const entry of group.entries) assert.equal(releaseYear(entry.date), group.year);
  }
  for (let i = 1; i < groups.length; i += 1) {
    assert.ok(groups[i - 1].year > groups[i].year, "year sections descend");
  }
  assert.equal(groups.reduce((sum, group) => sum + group.entries.length, 0), entries.length);

  const sample = entries[0];
  const filtered = filterReleasesByLab(entries, sample.lab);
  assert.ok(filtered.length >= 1);
  assert.ok(filtered.every((entry) => entry.lab === sample.lab));
  assert.equal(filterReleasesByLab(entries, null).length, entries.length);
  assert.equal(entries[0], sample, "filtering did not reorder the input");

  const counts = countReleasesByLab(entries);
  assert.equal(
    counts.reduce((sum, item) => sum + item.count, 0),
    entries.length,
  );
  assert.ok(counts.every((item) => item.lab.region === "global" || item.lab.region === "china"));
});

test("a malformed entry fails validation loudly, naming the field", () => {
  const cases = [
    ["a duplicate slug", [validEntry(), validEntry()], /duplicates the slug/],
    ["an impossible date", [{ ...validEntry(), date: "2023-02-30" }], /invalid date/],
    ["an unknown lab", [{ ...validEntry(), lab: "acme" }], /unknown lab/],
    ["an unknown type", [{ ...validEntry(), type: "video-game" }], /unknown type/],
    ["a slug that disagrees with its date", [{ ...validEntry(), slug: "2023-03-15-openai-gpt-4" }], /does not start with its date/],
    ["a slug that disagrees with its lab", [{ ...validEntry(), slug: "2023-03-14-meta-gpt-4" }], /does not name its lab/],
    ["a search URL", [{ ...validEntry(), officialUrl: "https://www.google.com/search?q=gpt-4" }], /aggregator|search/],
    ["a Wikipedia URL", [{ ...validEntry(), officialUrl: "https://en.wikipedia.org/wiki/GPT-4" }], /aggregator/],
    ["a relative URL", [{ ...validEntry(), officialUrl: "/news/gpt-4" }], /unparseable/],
    ["a missing English note", [{ ...validEntry(), note: { zh: "这是一个中文说明。" } }], /note\.en/],
    ["a Chinese-only English note", [{ ...validEntry(), note: { zh: "这是一个中文说明。", en: "这是中文。" } }], /note\.en must be written in English/],
    ["a note that is too short", [{ ...validEntry(), note: { zh: "太短", en: "Too short" } }], /12-180/],
    ["parameters without a unit", [{ ...validEntry(), parameters: "lots" }], /parameters/],
    ["a non-array file", { releases: [] }, /JSON array/],
  ];

  for (const [label, input, pattern] of cases) {
    assert.throws(() => validateReleaseEntries(input, "fixture.json"), pattern, label);
  }
});

test("a valid entry survives validation with every optional field understood", () => {
  const withParameters = { ...validEntry(), parameters: "8x7B MoE" };
  const [entry] = validateReleaseEntries([withParameters], "fixture.json");
  assert.equal(entry.parameters, "8x7B MoE");
  assert.equal(entry.openWeights, false);

  const open = validateReleaseEntries(
    [
      {
        ...validEntry(),
        slug: "2023-09-27-mistral-mistral-7b",
        date: "2023-09-27",
        lab: "mistral",
        model: "Mistral 7B",
        type: "llm",
        openWeights: true,
        parameters: "7B",
        officialUrl: "https://mistral.ai/news/announcing-mistral-7b/",
      },
    ],
    "fixture.json",
  )[0];
  assert.equal(open.openWeights, true);
  assert.equal(open.parameters, "7B");
});
