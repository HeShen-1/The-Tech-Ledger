import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getMarkets } from "../lib/markets.ts";
import { getCachedMarkets, getLastGoodMarkets, setLastGoodMarkets } from "../lib/cache.ts";
import {
  matchesConcept,
  parseEastmoneyIndices,
  parseThsHotList,
} from "../lib/markets/parsers.ts";

const fixture = (name) =>
  readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8");
const json = (name) => JSON.parse(fixture(name));
const content = (path) =>
  JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const config = content("../content/markets.json");

test("Markets retries partial feeds, falls back only on total failure and caches complete data", async (t) => {
  const env = process.env;
  t.after(() => { process.env = env; });
  process.env = { ...env, KV_URL: "", KV_REST_API_URL: "", KV_REST_API_TOKEN: "" };
  t.mock.method(console, "error", () => {});
  let indices;
  let hot;
  const fetch = t.mock.method(globalThis, "fetch", async (url) => {
    const payload = url.includes("eastmoney.com") ? indices : hot;
    if (!payload) throw new Error("offline");
    return Response.json(payload);
  });

  const flags = ({ healthy, partial, stale }) => ({ healthy, partial, stale });
  const partial = { healthy: false, partial: true, stale: false };
  const fresh = { healthy: true, partial: false, stale: false };

  const unavailable = await getMarkets();
  assert.deepEqual(flags(unavailable), { healthy: false, partial: false, stale: false });
  assert.deepEqual(unavailable.indices, []);
  assert.deepEqual(unavailable.hot, []);
  assert.equal(await getCachedMarkets(), null);
  assert.equal(await getLastGoodMarkets(), null);

  indices = json("eastmoney-indices.json");
  const quotes = await getMarkets();
  assert.deepEqual(flags(quotes), partial);
  assert.equal(quotes.indices.length, config.indexCodes.length);
  assert.equal(quotes.hot.length, 0);
  assert.equal(await getCachedMarkets(), null);
  assert.equal(await getLastGoodMarkets(), null);

  hot = json("ths-hot-list.json");
  const previous = {
    indices: quotes.indices,
    attribution: quotes.attribution,
    disclaimer: quotes.disclaimer,
    healthy: true,
    updatedAt: "2026-10-01T00:00:00.000Z",
    hot: parseThsHotList(hot, config.conceptAllowList, config.hotLimit),
  };
  await setLastGoodMarkets(previous);
  indices.data.diff.pop();
  const incompleteQuotes = await getMarkets();
  assert.equal(incompleteQuotes.indices.length, 2);
  assert.deepEqual(incompleteQuotes.hot, previous.hot);
  assert.deepEqual(flags(incompleteQuotes), partial);
  assert.equal(await getCachedMarkets(), null);
  assert.deepEqual(await getLastGoodMarkets(), previous);

  indices = null;
  const names = await getMarkets();
  assert.deepEqual(flags(names), partial);
  assert.equal(names.indices.length, 0);
  assert.deepEqual(names.hot, previous.hot);
  assert.equal(await getCachedMarkets(), null);
  assert.deepEqual(await getLastGoodMarkets(), previous);

  hot = null;
  assert.deepEqual(await getMarkets(), { ...previous, healthy: false, partial: false, stale: true });
  assert.equal(await getCachedMarkets(), null);
  assert.deepEqual(await getLastGoodMarkets(), previous);

  indices = json("eastmoney-indices.json");
  hot = json("ths-hot-list.json");
  const [complete, concurrent] = await Promise.all([getMarkets(), getMarkets()]);
  assert.equal(concurrent, complete);
  assert.deepEqual(flags(complete), fresh);
  assert.notEqual(complete.updatedAt, previous.updatedAt);
  assert.deepEqual(await getLastGoodMarkets(), complete);
  assert.deepEqual(await getCachedMarkets(), complete);
  assert.deepEqual(await getMarkets(), complete);
  assert.equal(fetch.mock.callCount(), 12);
});

test("Eastmoney index quotes become three factual entries", () => {
  const quotes = parseEastmoneyIndices(json("eastmoney-indices.json"));

  assert.equal(quotes.length, 3);
  assert.deepEqual(
    quotes.map((quote) => quote.name),
    ["上证指数", "深证成指", "创业板指"],
  );
  assert.equal(quotes[0].code, "000001");
  assert.equal(quotes[0].price, 3606.49);
  assert.equal(quotes[0].change, 129.61);
  assert.equal(quotes[0].changePercent, 3.73);
  assert.equal(quotes[2].quoteUrl, "https://quote.eastmoney.com/zs399006.html");
});

test("Eastmoney malformed payloads yield no quotes instead of fabricated rows", () => {
  assert.deepEqual(parseEastmoneyIndices(null), []);
  assert.deepEqual(parseEastmoneyIndices({ data: { diff: [{ f14: "上证指数" }] } }), []);
});

test("THS hot list keeps only AI-chain names and never leaks commentary", () => {
  const hot = parseThsHotList(
    json("ths-hot-list.json"),
    config.conceptAllowList,
    config.hotLimit,
  );

  assert.deepEqual(
    hot.map((entry) => entry.name),
    ["中际旭创", "北方华创", "汇川技术"],
    "云计算/白酒/无概念 names are filtered out",
  );
  assert.deepEqual(hot[0].concepts, ["共封装光学(CPO)", "算力租赁", "光通信"]);
  assert.equal(hot[0].heat, 210330);
  assert.equal(hot[0].changePercent, 6.82);
  assert.equal(hot[0].quoteUrl, "https://quote.eastmoney.com/sz300308.html");
  assert.equal(hot[1].quoteUrl, "https://quote.eastmoney.com/sz002371.html");

  // Vendor commentary is present in the payload but must never reach a row.
  const serialised = JSON.stringify(hot);
  assert.doesNotMatch(serialised, /VENDOR-COMMENTARY-MUST-NOT-LEAK/);
  assert.doesNotMatch(serialised, /analyse/);
});

test("THS hot list honours the limit and the allow-list is case-insensitive", () => {
  const one = parseThsHotList(json("ths-hot-list.json"), config.conceptAllowList, 1);
  assert.equal(one.length, 1);
  assert.equal(one[0].name, "中际旭创");

  assert.equal(matchesConcept("AI视频", ["ai"]), true);
  assert.equal(matchesConcept("共封装光学(CPO)", ["cpo"]), true);
  assert.equal(matchesConcept("白酒", ["芯片"]), false);
});

test("the allow-list content covers the required concept families", () => {
  for (const family of ["算力", "大模型", "AI", "芯片", "机器人"]) {
    assert.ok(
      config.conceptAllowList.some((term) => term.toLowerCase() === family.toLowerCase()),
      `allow-list is missing ${family}`,
    );
  }
  assert.ok(config.attribution.zh.length > 0);
  assert.ok(config.attribution.en.length > 0);
  assert.match(config.disclaimer.zh, /不构成/);
  assert.match(config.disclaimer.en, /not investment advice/i);
});
