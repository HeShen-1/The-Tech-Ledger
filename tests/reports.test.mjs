import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { getDigestDates } from "../lib/digest.ts";
import { setKvNamespaceForTests } from "../lib/kv.ts";

const date = "2026-11-30"; // Month-end Monday
const previousDate = "2026-11-25";
const dailyKey = "report:daily:" + date;
const previousDailyKey = "report:daily:" + previousDate;
const weeklyKey = "report:weekly:2026-W48";
const monthlyKey = "report:monthly:2026-11";
const report = { signals: [{ title: "Test", url: "https://example.org", source: "github" }] };
const editorialDate = "2099-06-02"; // Tuesday, no rollup scheduled
const editorialKey = "report:daily:" + editorialDate;
const editorialText = "当天的新闻总结。\n\n第二段。";

function mockDigestIssue(t, issueDate, editorial) {
  const archive = path.resolve("content", "digest");
  const filename = `${issueDate}.json`;
  const { statSync, readdirSync, readFileSync } = fs;
  t.mock.method(fs, "statSync", (target, ...args) => target === archive
    ? { mtimeMs: -Date.parse(issueDate) }
    : statSync(target, ...args));
  t.mock.method(fs, "readdirSync", (target, ...args) => target === archive
    ? [filename]
    : readdirSync(target, ...args));
  t.mock.method(fs, "readFileSync", (target, ...args) => target === path.join(archive, filename)
    ? JSON.stringify({ date: issueDate, items: [{ n: 1 }], editorial })
    : readFileSync(target, ...args));
}

async function mockPublish(t, {
  stallEditorial = false,
  stallWeeklyFacts = false,
  failWrite,
  frozenClock = false,
  existingEditorial = true,
  staleKeys = [],
  trending = report,
  mockLegacyDigest = true,
} = {}) {
  const env = process.env;
  t.after(() => { process.env = env; });
  process.env = { ...env, DEEPSEEK_API_KEY: "fixture" };
  if (mockLegacyDigest) mockDigestIssue(t, date);
  const reports = await import("../lib/reports.ts");
  const stored = new Map([
    ["report:dates", [previousDate]],
    [previousDailyKey, report],
    [previousDailyKey + ":ai", "weekly input"],
  ]);
  if (existingEditorial) stored.set(dailyKey + ":ai", "existing editorial");
  const stale = new Map(staleKeys.map((key) => [key, stored.get(key) ?? null]));
  const writes = new Map();
  const waits = [];
  let elapsedMs = 0;
  if (frozenClock) t.mock.method(Date, "now", () => Date.parse("2026-11-30T12:00:00Z"));
  t.after(() => setKvNamespaceForTests(null));
  setKvNamespaceForTests({
    async get(key, type) {
      assert.equal(type, "json");
      if (key.startsWith("trending:hourly:")) return trending;
      if (stallWeeklyFacts && key === previousDailyKey) {
        stallWeeklyFacts = false;
        return new Promise(() => {});
      }
      if (stale.has(key)) return stale.get(key);
      return stored.get(key) ?? null;
    },
    async put(key, value, options) {
      if (key === failWrite) throw new Error("factual write failed");
      const now = Date.now() + elapsedMs;
      if (now - writes.get(key) < 1000) throw new Error("KV write rate exceeded");
      writes.set(key, now);
      const days = key.endsWith(":ai:time") ? 1 : key.startsWith("report:daily:") ? 90 : 365;
      assert.equal(options?.expirationTtl, key === "report:dates" ? undefined : days * 86_400);
      stored.set(key, JSON.parse(value));
    },
  });
  const requests = [];
  const errors = t.mock.method(console, "error", () => {});
  const schedule = globalThis.setTimeout;
  t.mock.method(globalThis, "setTimeout", (fn, ms, ...args) => {
    if (frozenClock && ms === 1_000) {
      waits.push(ms);
      return schedule((...callbackArgs) => {
        elapsedMs += ms;
        fn(...callbackArgs);
      }, 1, ...args);
    }
    const shorten = (stallEditorial && ms === 25_000) || (stallWeeklyFacts && ms > 25_000);
    return schedule(fn, shorten ? 1 : ms, ...args);
  });

  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(url, "https://api.deepseek.com/chat/completions");
    const prompt = JSON.parse(init.body).messages[1].content;
    const request = { prompt, weekly: stored.get(weeklyKey), monthly: stored.get(monthlyKey) };
    requests.push(request);
    if (stallEditorial) {
      return new Promise((_, reject) => {
        init.signal.addEventListener("abort", () => {
          request.aborted = true;
          reject(init.signal.reason);
        }, { once: true });
      });
    }
    return Response.json({ choices: [{ message: { content: `editorial ${requests.length}` } }] });
  });

  return { ...reports, stored, requests, errors, waits };
}

test("weekly editorial timeout preserves the weekly facts and completes the daily and monthly reports", async (t) => {
  const { snapshotDaily, getWeeklyReport, stored, requests, errors } = await mockPublish(t, { stallEditorial: true });
  const result = await snapshotDaily(date);

  assert.equal(result.ok, true);
  assert.equal(result.editorial, "skipped");
  assert.equal(requests.length, 1);
  assert.equal(requests[0].aborted, true);
  assert.ok(errors.mock.calls.some(({ arguments: [message] }) => message.includes("ai-summary")));
  assert.deepEqual(stored.get(dailyKey).signals, report.signals);
  assert.deepEqual(stored.get(weeklyKey), {
    signals: report.signals,
    days: 1,
    snapshotAt: requests[0].weekly.snapshotAt,
    week: "2026-W48",
    aiEditorial: null,
  });
  assert.deepEqual(requests[0].weekly, stored.get(weeklyKey));
  assert.equal((await getWeeklyReport("2026-W48")).aiSummary, undefined);
  assert.deepEqual(stored.get(monthlyKey).signals, report.signals);
  assert.equal(stored.get(monthlyKey).aiEditorial, null);
});

test("a factual weekly timeout is retryable and still leaves time for the monthly report", async (t) => {
  const { snapshotDaily, stored, errors } = await mockPublish(t, { stallWeeklyFacts: true });
  assert.equal((await snapshotDaily(date)).ok, false);
  assert.ok(errors.mock.calls.some(({ arguments: [, error] }) => error?.message === "Rollup timed out"));
  assert.ok(stored.has(dailyKey));
  assert.equal(stored.has(weeklyKey), false);
  assert.ok(stored.has(monthlyKey));
});

for (const failWrite of [weeklyKey, monthlyKey]) {
  test(`a required ${failWrite} write failure makes the publish result retryable`, async (t) => {
    const { snapshotDaily, stored, errors } = await mockPublish(t, { failWrite });

    assert.equal((await snapshotDaily(date)).ok, false);
    assert.ok(errors.mock.calls.some(({ arguments: [, error] }) => error?.message.includes("factual write failed")));
    assert.equal(stored.has(failWrite), false);
    assert.ok(stored.has(dailyKey));
    assert.ok(stored.has(failWrite === weeklyKey ? monthlyKey : weeklyKey));
  });
}

test("successful editors update the factual rollups and legacy editorials remain readable", async (t) => {
  const { snapshotDaily, getWeeklyReport, getMonthlyReport, stored, requests } = await mockPublish(t);
  const legacy = "report:weekly:2026-W49";
  stored.set(legacy, { ...report, week: "2026-W49" });
  stored.set(legacy + ":ai", "legacy weekly editorial");

  assert.equal((await snapshotDaily(date)).ok, true);
  assert.equal(requests.length, 2);
  assert.equal(requests[0].weekly.aiEditorial, null);
  assert.equal(requests[1].monthly.aiEditorial, null);
  assert.match(requests[1].prompt, /\[Week 2026-W48\] editorial 1/);
  assert.match(requests[1].prompt, /\[Week 2026-W49\] legacy weekly editorial/);
  assert.deepEqual(stored.get(weeklyKey), { ...requests[0].weekly, aiEditorial: "editorial 1" });
  assert.deepEqual(stored.get(monthlyKey), { ...requests[1].monthly, aiEditorial: "editorial 2" });
  assert.equal((await getWeeklyReport("2026-W48")).aiSummary, "editorial 1");
  assert.equal((await getMonthlyReport("2026-11")).aiSummary, "editorial 2");
});

test("a frozen Workers clock still lets the weekly editorial write after one wait", async (t) => {
  const { generateWeeklyReport, stored, waits, errors } = await mockPublish(t, { frozenClock: true });
  const now = Date.now();

  assert.equal((await generateWeeklyReport("2026-W48", now + 200)).ok, true);
  assert.equal(Date.now(), now);
  assert.equal(stored.get(weeklyKey).aiEditorial, "editorial 1");
  assert.deepEqual(waits, [1_000]);
  assert.equal(errors.mock.callCount(), 0);
});

test("month-end Monday rollups use fresh publish data when KV reads remain stale", async (t) => {
  const trending = { signals: [{ title: "Month-end signal", url: "https://example.org/month-end", source: "github" }] };
  const { snapshotDaily, stored, requests, errors } = await mockPublish(t, {
    existingEditorial: false,
    staleKeys: ["report:dates", dailyKey, dailyKey + ":ai", weeklyKey],
    trending,
  });

  const result = await snapshotDaily(date);

  assert.equal(result.ok, true);
  assert.equal(result.editorial, "stored");
  assert.deepEqual(stored.get("report:dates"), [previousDate, date]);
  assert.deepEqual(stored.get(weeklyKey).signals, report.signals);
  assert.equal(stored.get(weeklyKey).days, 1);
  assert.deepEqual(stored.get(monthlyKey).signals, [...trending.signals, ...report.signals]);
  assert.equal(stored.get(monthlyKey).days, 2);
  assert.equal(stored.get(dailyKey + ":ai"), "editorial 1");
  assert.equal(stored.get(weeklyKey).aiEditorial, "editorial 2");
  assert.equal(stored.get(monthlyKey).aiEditorial, "editorial 3");
  assert.match(requests[1].prompt, /\[2026-11-25\] weekly input/);
  assert.match(requests[2].prompt, /\[Week 2026-W48\] editorial 2/);
  assert.match(requests[2].prompt, /\[2026-11-30\] editorial 1/);
  assert.equal(errors.mock.callCount(), 0);
});

test("the report index is sorted newest first and filters invalid dates", async (t) => {
  const { getReportDates, getDailyReport, stored } = await mockPublish(t, { mockLegacyDigest: false });
  const snapshotOnlyDate = "2099-06-01";
  const digestDates = getDigestDates();
  const sampleOlder = digestDates[1] ?? previousDate;
  const sampleNewer = digestDates[0] ?? date;
  stored.set("report:dates", [sampleOlder, snapshotOnlyDate, sampleNewer, sampleOlder, "2026-11-31"]);
  stored.set("report:daily:" + snapshotOnlyDate, report);
  stored.set("report:daily:" + snapshotOnlyDate + ":ai", "stored editorial");
  assert.deepEqual(await getReportDates(), [snapshotOnlyDate, ...digestDates]);
  assert.deepEqual(await getDailyReport(snapshotOnlyDate), { ...report, aiSummary: "stored editorial" });
});

test("published digest dates without snapshots or editorials are listed and readable", async (t) => {
  const { getReportDates, getDailyReport, stored } = await mockPublish(t, { mockLegacyDigest: false });
  const historicalDate = "2026-09-15";
  const missingDate = "1900-01-01";
  mockDigestIssue(t, historicalDate);
  stored.clear();
  stored.set("report:dates", [missingDate]);

  const historical = {
    date: historicalDate,
    snapshotAt: `${historicalDate}T02:00:00.000Z`,
    signals: [],
    total: 0,
    sources: [],
    aiSummary: undefined,
  };
  assert.ok((await getReportDates()).includes(historicalDate));
  assert.deepEqual(await getDailyReport(historicalDate), historical);
  assert.equal(await getDailyReport(missingDate), null);
  assert.equal(await getDailyReport("2026-09-31"), null);

  setKvNamespaceForTests(null);
  assert.deepEqual(await getReportDates(), getDigestDates());
  assert.deepEqual(await getDailyReport(historicalDate), historical);
});

test("digest editorials are listed and readable without a stored snapshot or KV binding", async (t) => {
  const { getReportDates, getDailyReport, stored } = await mockPublish(t, { mockLegacyDigest: false });
  mockDigestIssue(t, editorialDate, editorialText);
  stored.clear();
  assert.deepEqual(await getReportDates(), [editorialDate]);
  const fallback = {
    date: editorialDate,
    snapshotAt: `${editorialDate}T02:00:00.000Z`,
    signals: [],
    total: 0,
    sources: [],
    aiSummary: editorialText,
  };
  assert.deepEqual(await getDailyReport(editorialDate), fallback);
  assert.equal(await getDailyReport(date), null);
  stored.set("report:dates", [date, editorialDate]);
  assert.deepEqual(await getReportDates(), [editorialDate, date]);
  setKvNamespaceForTests(null);
  assert.deepEqual(await getReportDates(), [editorialDate]);
  assert.deepEqual(await getDailyReport(editorialDate), fallback);
});

test("the digest editorial takes precedence over stored and newly generated DeepSeek text", async (t) => {
  const { snapshotDaily, getDailyReport, stored, requests } = await mockPublish(t, { mockLegacyDigest: false });
  mockDigestIssue(t, editorialDate, editorialText);
  stored.set(editorialKey, report);
  stored.set(editorialKey + ":ai", "old DeepSeek editorial");
  assert.deepEqual(await getDailyReport(editorialDate), { ...report, aiSummary: editorialText });

  stored.delete(editorialKey + ":ai");
  assert.deepEqual(await snapshotDaily(editorialDate), {
    ok: true,
    key: editorialDate,
    digestFound: true,
    editorial: "stored",
  });
  assert.equal(stored.get(editorialKey + ":ai"), editorialText);
  assert.deepEqual(stored.get(editorialKey).signals, report.signals);
  assert.equal(requests.length, 0);
});

test("without a DeepSeek key, a legacy issue still stores facts and leaves its editorial unset", async (t) => {
  const { snapshotDaily, stored, requests, errors } = await mockPublish(t, { existingEditorial: false });
  delete process.env.DEEPSEEK_API_KEY;
  const result = await snapshotDaily(date);
  assert.equal(result.ok, true);
  assert.equal(result.editorial, "unset");
  assert.ok(stored.has(dailyKey));
  assert.ok(stored.has(weeklyKey));
  assert.ok(stored.has(monthlyKey));
  assert.equal(stored.has(dailyKey + ":ai"), false);
  assert.equal(requests.length, 0);
  assert.equal(errors.mock.callCount(), 0);
});

test("daily and date-index write failures are retryable before synthesis", async (t) => {
  for (const failWrite of [dailyKey, "report:dates"]) {
    await t.test(failWrite, async (t) => {
      const { snapshotDaily, requests, stored } = await mockPublish(t, { failWrite });
      assert.equal((await snapshotDaily(date)).ok, false);
      assert.deepEqual(stored.get("report:dates"), [previousDate]);
      assert.equal(requests.length, 0);
    });
  }
});
