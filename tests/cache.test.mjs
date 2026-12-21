import test from "node:test";
import assert from "node:assert/strict";
import { kvAvailable, kvGet, kvSet, kvSetAdd, kvSetMembers, setKvNamespaceForTests } from "../lib/kv.ts";
import {
  getCachedMarkets, getCachedSources, getCachedTrending, getLastGoodMarkets, getLastGoodTrending,
  setCachedMarkets, setCachedSources, setCachedTrending, setLastGoodMarkets, setLastGoodTrending,
} from "../lib/cache.ts";

function mockKv(t) {
  const stored = new Map();
  setKvNamespaceForTests({
    async get(key, type) {
      assert.equal(type, "json");
      return stored.get(key)?.value ?? null;
    },
    async put(key, text, options) {
      stored.set(key, { value: JSON.parse(text), options });
    },
  });
  t.after(() => setKvNamespaceForTests(null));
  return stored;
}

test("plain Node has no Cloudflare binding", async () => {
  assert.equal(await kvAvailable(), false);
  assert.equal(await kvGet("missing"), null);
});

test("KV rounds up TTLs, clamps to 60s and supports non-expiring JSON", async (t) => {
  const stored = mockKv(t);
  assert.equal(await kvAvailable(), true);
  for (const [ttl, expected] of [[0, 60], [10, 60], [60, 60], [60.5, 61], [3600, 3600]]) {
    await kvSet("hour", "value", ttl);
    assert.deepEqual(stored.get("hour").options, { expirationTtl: expected });
    assert.equal(await kvGet("hour"), "value");
  }
  await kvSet("last", { total: 2 });
  assert.deepEqual(stored.get("last"), { value: { total: 2 }, options: undefined });
});

test("KV set members are sorted unique JSON strings, even for an absent index", async (t) => {
  const stored = mockKv(t);
  const key = "report:dates";
  assert.deepEqual(await kvSetMembers(key), []);
  for (const day of ["2026-12-20", "2026-12-17", "2026-12-20"]) await kvSetAdd(key, day);
  const expected = ["2026-12-17", "2026-12-20"];
  assert.deepEqual(stored.get(key).value, expected);
  await kvSet(key, ["2026-12-20", null, "2026-12-17", "2026-12-17"]);
  assert.deepEqual(await kvSetMembers(key), expected);
});

const trending = { signals: [{ title: "signal" }], stale: false };
const markets = { indices: [{}], hot: [{}], healthy: true };
const sources = { sources: [{ status: "ok" }] };

test("UTC hourly keys roll over before KV expiry, while last-good values persist", async (t) => {
  const stored = mockKv(t);
  // Sunday 23:59:50Z -> all markets closed -> 1800s bucket; 10s left before midnight rollover
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-20T23:59:50Z") });
  await setCachedTrending(trending);
  await setLastGoodTrending(trending);
  await setCachedMarkets(markets);
  await setLastGoodMarkets(markets);
  await setCachedSources(sources);
  assert.equal(stored.get("trending:hourly:v3:2026-12-20T23").options.expirationTtl, 60);
  const marketBucket = Math.floor(Date.parse("2026-12-20T23:59:50Z") / 1_800_000);
  assert.equal(stored.get(`markets:live:v2:1800:${marketBucket}`).options.expirationTtl, 60);
  assert.equal(stored.get("trending:last:v3").options, undefined);
  assert.equal(stored.get("markets:last:v2").options, undefined);
  assert.equal(stored.get("sources:latest").options.expirationTtl, 300);
  assert.deepEqual(await getCachedTrending(), trending);
  assert.deepEqual(await getCachedMarkets(), markets);
  assert.deepEqual(await getCachedSources(), sources);
  t.mock.timers.tick(10_000);
  assert.equal(await getCachedTrending(), null);
  assert.equal(await getCachedMarkets(), null);
  assert.deepEqual(await getLastGoodTrending(), trending);
  assert.deepEqual(await getLastGoodMarkets(), markets);
});

test("Markets KV cache tightens to 3-minute buckets during open trading sessions", async (t) => {
  const stored = mockKv(t);
  // Monday 02:02:50Z = 10:02:50 CST -> CN/HK open -> 180s bucket with 10s remaining
  const now = Date.parse("2026-12-21T02:02:50Z");
  t.mock.timers.enable({ apis: ["Date"], now });
  await setCachedMarkets(markets);
  const bucket = Math.floor(now / 180_000);
  assert.equal(stored.get(`markets:live:v2:180:${bucket}`).options.expirationTtl, 60);
  assert.deepEqual(await getCachedMarkets(), markets);
  t.mock.timers.tick(10_000);
  assert.equal(await getCachedMarkets(), null);
});

test("empty, stale and unhealthy payloads cannot replace good data", async (t) => {
  const stored = mockKv(t);
  for (const data of [{ signals: [] }, { ...trending, stale: true }]) {
    await setCachedTrending(data);
    await setLastGoodTrending(data);
  }
  for (const flags of [{ healthy: false }, { stale: true }, { partial: true }, { hot: [] }]) {
    await setCachedMarkets({ ...markets, ...flags });
    await setLastGoodMarkets({ ...markets, ...flags });
  }
  assert.equal(stored.size, 0);
});

test("only a missing binding uses memory, including across UTC hour boundaries", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-20T16:59:59Z") });
  setKvNamespaceForTests(null);
  await setCachedTrending(trending);
  await setCachedMarkets(markets);
  await setLastGoodTrending(trending);
  assert.equal(await getCachedTrending(), trending);
  assert.equal(await getCachedMarkets(), markets);
  mockKv(t);
  assert.equal(await getCachedTrending(), null);
  assert.equal(await getLastGoodTrending(), null);
  setKvNamespaceForTests(null);
  t.mock.timers.tick(1_000);
  assert.equal(await getCachedTrending(), null);
  assert.equal(await getCachedMarkets(), null);
  assert.equal(await getLastGoodTrending(), trending);
});

test("KV errors never leak a previously cached memory value or write into memory", async (t) => {
  setKvNamespaceForTests(null);
  await setLastGoodTrending(trending);
  const fail = async () => { throw new Error("KV unavailable"); };
  setKvNamespaceForTests({ get: fail, put: fail });
  t.after(() => setKvNamespaceForTests(null));
  const errors = t.mock.method(console, "error", () => {});
  assert.equal(await getLastGoodTrending(), null);
  await setLastGoodTrending({ signals: [{ title: "new" }] });
  assert.equal(errors.mock.callCount(), 2);
  setKvNamespaceForTests(null);
  assert.equal(await getLastGoodTrending(), trending);
});
