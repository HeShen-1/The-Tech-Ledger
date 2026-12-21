import test from "node:test";
import assert from "node:assert/strict";
import { kvAvailable } from "../lib/cache.ts";

test("KV recognizes placeholders without rejecting an embedded xxx in a token", (t) => {
  const env = process.env;
  t.after(() => { process.env = env; });
  process.env = { ...env, KV_REST_API_URL: "https://cache.example", KV_URL: "" };
  for (const token of ["xxx", "sk-xxx", "fc-xxx"]) {
    process.env.KV_REST_API_TOKEN = token;
    assert.equal(kvAvailable(), false);
  }
  process.env.KV_REST_API_TOKEN = "abcxxxdef";
  assert.equal(kvAvailable(), true);
  for (const url of ["https://xxx.example", "https://cache.example/xxx"]) {
    process.env.KV_REST_API_URL = url;
    assert.equal(kvAvailable(), false);
  }
});
