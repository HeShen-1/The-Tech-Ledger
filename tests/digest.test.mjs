import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { getAllDigests, getDigest, getDigestDates, getDigestItem } from "../lib/digest.ts";
import { loadReleases } from "../lib/releases.ts";

test("a cold Digest lookup reads one safe path and a warm lookup reuses the archive", (t) => {
  const read = t.mock.method(fs, "readFileSync");
  assert.equal(getDigest("../markets"), null);
  assert.equal(read.mock.callCount(), 0);
  const date = "2026-12-17";
  assert.equal(getDigest(date)?.date, date);
  assert.equal(read.mock.callCount(), 1);
  const issue = getAllDigests().find((digest) => digest.date === date);
  const reads = read.mock.callCount();
  assert.equal(getDigest(date), issue);
  assert.equal(read.mock.callCount(), reads);
});

test("a missing Worker content directory serves the same issues and releases as disk", (t) => {
  const digests = getAllDigests();
  const releases = loadReleases();
  const { date, items } = digests[0];
  const unavailable = () => { throw new Error("no content filesystem"); };
  t.mock.method(fs, "statSync", unavailable);
  t.mock.method(fs, "readdirSync", unavailable);
  t.mock.method(fs, "readFileSync", unavailable);

  assert.deepEqual(getDigestDates(), digests.map((issue) => issue.date));
  assert.deepEqual(getAllDigests(), digests);
  assert.deepEqual(getDigest(date), digests[0]);
  assert.deepEqual(getDigestItem(date, items[0].n), items[0]);
  assert.equal(getDigest("../markets"), null);
  assert.equal(getDigest("1900-01-01"), null);
  assert.deepEqual(loadReleases(), releases);
});

test("empty directory listings and cold empty file reads fall back to bundled content", async (t) => {
  const digests = getAllDigests();
  const releases = loadReleases();
  const cold = await import("../lib/digest.ts?empty-directory");
  t.mock.method(fs, "readdirSync", () => []);
  t.mock.method(fs, "readFileSync", () => "");

  assert.deepEqual(cold.getDigest(digests[0].date), digests[0]);
  assert.deepEqual(cold.getAllDigests(), digests);
  assert.deepEqual(loadReleases(), releases);
});

test("a malformed on-disk issue is not replaced with a stale bundle", async (t) => {
  const cold = await import("../lib/digest.ts?malformed");
  t.mock.method(fs, "readFileSync", () => "{");
  assert.equal(cold.getDigest("2026-12-20"), null);
  assert.throws(() => loadReleases(), /invalid JSON/);
});
