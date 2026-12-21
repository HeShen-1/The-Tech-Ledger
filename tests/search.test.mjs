import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import {
  MAX_INDEX_BYTES,
  buildDigestSearchItems,
  buildSearchIndex,
  toReleaseSearchItems,
  toSearchItems,
} from "../lib/search.ts";
import {
  countSearchItems,
  groupSearchItems,
  rankSearchItems,
  resultHref,
} from "../lib/search-query.ts";
import { getAllDigests } from "../lib/digest.ts";
import { getReleases } from "../lib/releases.ts";

/**
 * Search index tests.
 *
 * The index is generated at build time from the same commit that renders the
 * pages (ADR-0002), so the highest-value assertions are the contract ones: the
 * payload stays inside its byte budget, both kinds are present, Model Releases
 * deep-link to the anchors the Releases page actually renders, and the News
 * inline search can only ever see Digest Items.
 */

const DATASET_DIR = new URL("../content/releases/", import.meta.url);

const datasetSlugs = new Set(
  readdirSync(DATASET_DIR)
    .filter((name) => /^\d{4}\.json$/.test(name))
    .flatMap((name) =>
      JSON.parse(readFileSync(new URL(name, DATASET_DIR), "utf8")).map(
        (entry) => entry.slug,
      ),
    ),
);

const index = buildSearchIndex();

const digestItem = (overrides = {}) => ({
  kind: "digest",
  date: "2026-11-29",
  n: 1,
  title: "OpenAI ships a new agent runtime",
  summary: "A short summary about agents and tooling.",
  sourceName: "The Verge",
  ...overrides,
});

const releaseItem = (overrides = {}) => ({
  kind: "release",
  slug: "2026-01-27-moonshot-kimi-k2-5",
  date: "2026-01-27",
  model: "Kimi K2.5",
  lab: "Moonshot AI",
  type: "multimodal",
  openWeights: true,
  summary: {
    zh: "月之暗面发布 Kimi K2.5。",
    en: "Moonshot AI released Kimi K2.5.",
  },
  ...overrides,
});

test("the index carries both kinds and stays well under the byte budget", () => {
  const counts = countSearchItems(index.items);
  assert.ok(counts.digests > 0, "expected Digest Items in the index");
  assert.ok(counts.releases > 0, "expected Model Releases in the index");
  assert.equal(counts.digests + counts.releases, index.items.length);
  assert.equal(index.version, 2);

  const bytes = Buffer.byteLength(JSON.stringify(index), "utf8");
  assert.ok(
    bytes < MAX_INDEX_BYTES,
    `index is ${bytes} bytes, over the ${MAX_INDEX_BYTES}-byte budget`,
  );
});

test("96-character excerpts leave room for more issues in the v2 index", () => {
  const [item] = toSearchItems([{ date: "2026-12-01", items: [digestItem({ summary: "文".repeat(200) })] }]);
  assert.equal(item.summary, "文".repeat(96));
  const remaining = MAX_INDEX_BYTES - Buffer.byteLength(JSON.stringify(index), "utf8");
  assert.ok(remaining >= 100_000, "less than 100 KB left for new issues");
});

test("every Model Release in the index deep-links to a real Releases anchor", () => {
  const releases = index.items.filter((item) => item.kind === "release");
  assert.equal(releases.length, getReleases().length);

  for (const item of releases) {
    assert.ok(datasetSlugs.has(item.slug), `unknown slug ${item.slug}`);
    assert.equal(resultHref(item), `/releases#${item.slug}`);
    assert.equal(resultHref(item, "en"), `/en/releases#${item.slug}`);
  }
});

test("a lab or model name finds its Model Releases", () => {
  const labHits = rankSearchItems(index.items, "OpenAI").filter(
    (hit) => hit.item.kind === "release",
  );
  assert.ok(labHits.length > 0, "expected OpenAI releases");
  assert.ok(labHits.every((hit) => resultHref(hit.item).startsWith("/releases#")));

  const modelHits = rankSearchItems(index.items, "GPT-4o").filter(
    (hit) => hit.item.kind === "release",
  );
  assert.ok(modelHits.length > 0, "expected a GPT-4o release");
});

test("the overlay groups results by kind and keeps both groups when both match", () => {
  const items = [
    digestItem(),
    digestItem({ date: "2026-11-28", n: 2, title: "An agent framework roundup" }),
    releaseItem({ model: "Agent SDK", lab: "OpenAI" }),
    releaseItem({
      slug: "2026-02-01-openai-agent-runtime",
      date: "2026-02-01",
      model: "Agent Runtime",
      lab: "OpenAI",
    }),
  ];
  const groups = groupSearchItems(items, "agent");

  assert.deepEqual(
    groups.map((group) => group.kind),
    ["digest", "release"],
  );
  assert.equal(groups[0].results.length, 2);
  assert.equal(groups[1].results.length, 2);
  assert.ok(groups[0].results.every((hit) => hit.item.kind === "digest"));
  assert.ok(groups[1].results.every((hit) => hit.item.kind === "release"));
});

test("each group is capped so one kind cannot crowd out the other", () => {
  const items = Array.from({ length: 20 }, (_, i) =>
    releaseItem({
      slug: `2026-01-${String(i + 1).padStart(2, "0")}-openai-gpt-${i}`,
      model: `GPT-${i}`,
    }),
  );
  const [group] = groupSearchItems(items, "gpt", "zh", 4);
  assert.equal(group.kind, "release");
  assert.equal(group.results.length, 4);
});

test("Model Release search matches both language fields but shows one per locale", () => {
  const items = [releaseItem()];
  assert.equal(rankSearchItems(items, "月之暗面").length, 1);
  assert.equal(rankSearchItems(items, "moonshot").length, 1);
  assert.equal(rankSearchItems(items, "nothing-here").length, 0);
});

test("the News inline search reads the shared index and only ever sees Digest Items", () => {
  // /news 用的是 /search-index.json 同一个构建函数产出的 Digest 切片。
  const digestItems = buildDigestSearchItems();
  assert.ok(digestItems.length > 0);
  assert.ok(digestItems.every((item) => item.kind === "digest"));
  assert.equal(digestItems.length, countSearchItems(index.items).digests);

  // 逐项一致（顺序、标题、摘要、日期、来源），不是只比数量。
  assert.deepEqual(
    index.items.filter((item) => item.kind === "digest"),
    digestItems,
  );
  assert.deepEqual(digestItems, toSearchItems(getAllDigests()));

  const results = rankSearchItems(digestItems, "AI");
  assert.ok(results.every((hit) => hit.item.kind === "digest"));

  const releases = toReleaseSearchItems(getReleases());
  assert.ok(releases.length > 0);
  assert.ok(releases.every((item) => item.kind === "release"));
});
