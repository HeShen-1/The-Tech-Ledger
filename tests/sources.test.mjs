import test from "node:test";
import assert from "node:assert/strict";
import { getSourceStatuses } from "../lib/sources.ts";

/**
 * Source Desk health maps a Source run onto the shared Source definitions.
 * The run-aware call is what /signals and /reports use, so a Source absent from
 * the run must read as `unknown`, never as a fabricated healthy zero.
 */

const runs = [
  { source: "huggingface", status: "timeout", latency: 9001, count: 0, error: "aborted" },
  { source: "github", status: "ok", latency: 120, count: 15 },
];

test("Source runs map onto the definition order with real counts", async () => {
  const statuses = await getSourceStatuses(runs);

  assert.deepEqual(
    statuses.map((status) => status.name),
    ["GitHub Trending", "arXiv", "Hugging Face"],
  );
  assert.deepEqual(
    statuses.map((status) => status.status),
    ["ok", "unknown", "timeout"],
  );
  assert.deepEqual(
    statuses.map((status) => status.count),
    [15, 0, 0],
  );
  assert.deepEqual(
    statuses.map((status) => status.latency),
    [120, 0, 9001],
  );
});

test("an empty run list reports unknown rather than a healthy zero", async () => {
  const statuses = await getSourceStatuses([]);
  assert.equal(statuses.length, 3);
  assert.ok(statuses.every((status) => status.status === "unknown"));
  assert.ok(statuses.every((status) => status.count === 0));
});
