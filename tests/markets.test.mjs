import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
