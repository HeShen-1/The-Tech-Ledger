import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getMarkets } from "../lib/markets.ts";
import { getCachedMarkets, getLastGoodMarkets, setLastGoodMarkets } from "../lib/cache.ts";
import {
  matchesConcept,
  parseEastmoneyIndices,
  parseTencentQuotes,
  parseThsHotList,
} from "../lib/markets/parsers.ts";
import {
  getMarketSessions,
  MARKETS_CLOSED_TTL_SECONDS,
  MARKETS_OPEN_TTL_SECONDS,
  marketsCacheTtlSeconds,
  marketsPollIntervalMs,
} from "../lib/markets/session.ts";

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
  let quotesText;
  let hot;
  const fetch = t.mock.method(globalThis, "fetch", async (url) => {
    if (String(url).includes("gtimg.cn")) {
      if (!quotesText) throw new Error("offline");
      return new Response(Buffer.from(quotesText, "utf8"), {
        status: 200,
        headers: { "Content-Type": "text/plain" },
      });
    }
    if (!hot) throw new Error("offline");
    return Response.json(hot);
  });

  const flags = ({ healthy, partial, stale }) => ({ healthy, partial, stale });
  const partial = { healthy: false, partial: true, stale: false };
  const fresh = { healthy: true, partial: false, stale: false };

  const unavailable = await getMarkets();
  assert.deepEqual(flags(unavailable), { healthy: false, partial: false, stale: false });
  assert.deepEqual(unavailable.indices, []);
  assert.deepEqual(unavailable.techStocks, []);
  assert.deepEqual(unavailable.hot, []);
  assert.equal(await getCachedMarkets(), null);
  assert.equal(await getLastGoodMarkets(), null);

  quotesText = fixture("tencent-quotes.txt");
  const quotesOnly = await getMarkets();
  assert.deepEqual(flags(quotesOnly), partial);
  assert.equal(quotesOnly.indices.length, config.indices.length);
  assert.equal(quotesOnly.techStocks.length, config.techStocks.length);
  assert.equal(quotesOnly.hot.length, 0);
  assert.equal(await getCachedMarkets(), null);
  assert.equal(await getLastGoodMarkets(), null);

  hot = json("ths-hot-list.json");
  const previous = {
    indices: quotesOnly.indices,
    techStocks: quotesOnly.techStocks,
    attribution: quotesOnly.attribution,
    disclaimer: quotesOnly.disclaimer,
    healthy: true,
    updatedAt: "2026-10-01T00:00:00.000Z",
    hot: parseThsHotList(hot, config.conceptAllowList, config.hotLimit),
  };
  await setLastGoodMarkets(previous);

  // Drop one configured symbol -> partial, must not cache or overwrite last-good
  quotesText = fixture("tencent-quotes.txt")
    .split("\n")
    .filter((line) => !line.startsWith("v_usNVDA="))
    .join("\n");
  const incompleteQuotes = await getMarkets();
  assert.equal(incompleteQuotes.techStocks.length, config.techStocks.length - 1);
  assert.deepEqual(incompleteQuotes.hot, previous.hot);
  assert.deepEqual(flags(incompleteQuotes), partial);
  assert.equal(await getCachedMarkets(), null);
  assert.deepEqual(await getLastGoodMarkets(), previous);

  quotesText = null;
  const namesOnly = await getMarkets();
  assert.deepEqual(flags(namesOnly), partial);
  assert.equal(namesOnly.indices.length, 0);
  assert.equal(namesOnly.techStocks.length, 0);
  assert.deepEqual(namesOnly.hot, previous.hot);
  assert.equal(await getCachedMarkets(), null);
  assert.deepEqual(await getLastGoodMarkets(), previous);

  hot = null;
  assert.deepEqual(await getMarkets(), { ...previous, healthy: false, partial: false, stale: true });
  assert.equal(await getCachedMarkets(), null);
  assert.deepEqual(await getLastGoodMarkets(), previous);

  quotesText = fixture("tencent-quotes.txt");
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

test("Tencent quotes parse all configured global indices and AI core tech stocks", () => {
  const { indices, techStocks } = parseTencentQuotes(
    fixture("tencent-quotes.txt"),
    config.indices,
    config.techStocks,
  );

  assert.equal(indices.length, config.indices.length);
  assert.deepEqual(
    indices.map((quote) => quote.code),
    ["000001", "399001", "399006", "000688", "HSTECH", "NDX", "SOXX"],
  );
  assert.equal(indices[0].region, "cn");
  assert.equal(indices[4].region, "hk");
  assert.equal(indices[4].nameEn, "Hang Seng Tech");
  assert.equal(indices[5].price, 27826.76);
  assert.equal(indices[5].changePercent, 1.53);

  assert.equal(techStocks.length, config.techStocks.length);
  assert.equal(techStocks[0].code, "NVDA");
  assert.equal(techStocks[0].currency, "USD");
  assert.equal(techStocks[0].price, 141.22);
  assert.equal(techStocks[0].change, 3.45);
  assert.equal(techStocks[0].changePercent, 2.5);
  assert.equal(techStocks[8].code, "00700");
  assert.equal(techStocks[8].region, "hk");
  assert.equal(techStocks[8].currency, "HKD");
  assert.equal(techStocks[8].nameEn, "Tencent");
});

test("Tencent malformed payloads yield empty arrays instead of fabricated rows", () => {
  assert.deepEqual(parseTencentQuotes(null, config.indices, config.techStocks), {
    indices: [],
    techStocks: [],
  });
  assert.deepEqual(parseTencentQuotes('v_usNVDA="bad~data";', config.indices, config.techStocks), {
    indices: [],
    techStocks: [],
  });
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

test("market session detection tightens TTL during CN/HK/US trading hours", () => {
  // Monday 10:00 CST = 02:00 UTC -> CN & HK open, US closed
  const cnOpen = new Date("2026-12-21T02:00:00Z");
  assert.deepEqual(getMarketSessions(cnOpen), { cn: true, hk: true, us: false, anyOpen: true });
  assert.equal(marketsCacheTtlSeconds(cnOpen), MARKETS_OPEN_TTL_SECONDS);
  assert.equal(marketsPollIntervalMs(cnOpen), 60_000);

  // Monday 15:30 CST = 07:30 UTC -> CN closed, HK still open (until 16:00), US closed
  const hkOnly = new Date("2026-12-21T07:30:00Z");
  assert.deepEqual(getMarketSessions(hkOnly), { cn: false, hk: true, us: false, anyOpen: true });
  assert.equal(marketsCacheTtlSeconds(hkOnly), MARKETS_OPEN_TTL_SECONDS);

  // Monday 10:30 EST = 15:30 UTC -> US open, CN & HK closed
  const usOpen = new Date("2026-12-21T15:30:00Z");
  assert.deepEqual(getMarketSessions(usOpen), { cn: false, hk: false, us: true, anyOpen: true });
  assert.equal(marketsCacheTtlSeconds(usOpen), MARKETS_OPEN_TTL_SECONDS);

  // Sunday 12:00 UTC -> all closed
  const weekend = new Date("2026-12-20T12:00:00Z");
  assert.deepEqual(getMarketSessions(weekend), { cn: false, hk: false, us: false, anyOpen: false });
  assert.equal(marketsCacheTtlSeconds(weekend), MARKETS_CLOSED_TTL_SECONDS);
  assert.equal(marketsPollIntervalMs(weekend), 300_000);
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
