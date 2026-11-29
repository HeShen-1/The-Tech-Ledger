import test from "node:test";
import assert from "node:assert/strict";
import { selectEditionSignals } from "../lib/wire.ts";

const signal = (id, source, rankScore) => ({
  id,
  title: id,
  url: `https://example.com/${id}`,
  source,
  sourceLabel: `${source}.example`,
  score: 1,
  scoreLabel: "metric",
  rankScore,
  timestamp: "2026-11-29T12:00:00.000Z",
  summary: null,
  readTime: null,
  category: "Test",
});

test("the edition interleaves Sources so research is not crowded out", () => {
  const signals = [
    signal("gh-1", "github", 1),
    signal("gh-2", "github", 0.94),
    signal("gh-3", "github", 0.87),
    signal("hf-1", "huggingface", 0.99),
    signal("hf-2", "huggingface", 0.93),
    signal("hf-3", "huggingface", 0.86),
    signal("ar-1", "arxiv", 0.69),
    signal("ar-2", "arxiv", 0.68),
  ];

  const edition = selectEditionSignals(signals, 6);
  assert.equal(edition.length, 6);
  assert.ok(
    edition.some((entry) => entry.source === "arxiv"),
    "arXiv must reach the front page even when its decay is lower",
  );
  // Display order is still the ranked order after selection.
  for (let i = 1; i < edition.length; i++) {
    assert.ok(edition[i - 1].rankScore >= edition[i].rankScore);
  }
});

test("the edition stops honestly when a Source has nothing", () => {
  const edition = selectEditionSignals([signal("gh-1", "github", 1)], 10);
  assert.deepEqual(
    edition.map((entry) => entry.id),
    ["gh-1"],
  );
  assert.deepEqual(selectEditionSignals([], 10), []);
  assert.deepEqual(selectEditionSignals([signal("gh-1", "github", 1)], 0), []);
});
