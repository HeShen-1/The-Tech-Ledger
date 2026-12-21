import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { getAllDigests, getDigest } from "../lib/digest.ts";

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
