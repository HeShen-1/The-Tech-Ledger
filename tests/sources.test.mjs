import test from "node:test";
import assert from "node:assert/strict";
import { getSourceStatuses } from "../lib/sources.ts";
import { refreshTrending } from "../lib/aggregator.ts";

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

test("all 15 older arXiv papers survive the ranking of three full feeds", async (t) => {
  const env = process.env;
  t.after(() => { process.env = env; });
  process.env = { ...env, KV_URL: "", KV_REST_API_URL: "", KV_REST_API_TOKEN: "" };
  const ids = Array.from("abcdefghijklmno");
  const github = ids.map((id) =>
    `<article class="Box-row"><h2><a href="/g/${id}"></a></h2></article>`).join("");
  const papers = ids.map((id, n) =>
    `<entry><title>AI ${id}</title><id>https://arxiv.org/abs/2001.${n}</id>` +
    "<published>2020-01-01T00:00:00Z</published></entry>").join("");
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url.includes("github.com")) return new Response(github);
    if (url.includes("arxiv.org")) return new Response(papers);
    return Response.json(ids.map((id) => ({ id: `h/${id}`, trendingScore: 10 })));
  });
  const { signals } = await refreshTrending();
  assert.equal(signals.length, 45);
  assert.equal(signals.filter((s) => s.source === "arxiv").length, 15);
  assert.ok(signals.every((s, i) => !i || s.rankScore <= signals[i - 1].rankScore));
});
