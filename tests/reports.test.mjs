import test from "node:test";
import assert from "node:assert/strict";
import { setKvNamespaceForTests } from "../lib/kv.ts";

const date = "2026-11-30"; // Month-end Monday
const previousDate = "2026-11-25";
const dailyKey = "report:daily:" + date;
const weeklyKey = "report:weekly:2026-W48";
const monthlyKey = "report:monthly:2026-11";
const report = { signals: [{ title: "Test", url: "https://example.org", source: "github" }] };

async function mockPublish(t, { stallEditorial = false, stallWeeklyDates = false, failWrite } = {}) {
  const env = process.env;
  t.after(() => { process.env = env; });
  process.env = { ...env, DEEPSEEK_API_KEY: "fixture" };
  const reports = await import("../lib/reports.ts");
  const stored = new Map([
    ["report:dates", [previousDate]],
    [dailyKey + ":ai", "existing editorial"],
    ["report:daily:" + previousDate, report],
    ["report:daily:" + previousDate + ":ai", "weekly input"],
  ]);
  const writes = new Map();
  t.after(() => setKvNamespaceForTests(null));
  setKvNamespaceForTests({
    async get(key, type) {
      assert.equal(type, "json");
      if (key.startsWith("trending:hourly:")) return report;
      if (stallWeeklyDates && key === "report:dates" && writes.has(key)) {
        stallWeeklyDates = false;
        return new Promise(() => {});
      }
      return stored.get(key) ?? null;
    },
    async put(key, value, options) {
      if (key === failWrite) throw new Error("factual write failed");
      const now = Date.now();
      if (now - writes.get(key) < 1000) throw new Error("KV write rate exceeded");
      writes.set(key, now);
      const days = key.startsWith("report:daily:") ? 90 : 365;
      assert.equal(options?.expirationTtl, key === "report:dates" ? undefined : days * 86_400);
      stored.set(key, JSON.parse(value));
    },
  });
  const requests = [];
  const errors = t.mock.method(console, "error", () => {});
  const schedule = globalThis.setTimeout;
  t.mock.method(globalThis, "setTimeout", (fn, ms, ...args) => {
    const shorten = (stallEditorial && ms === 25_000) || (stallWeeklyDates && ms > 25_000);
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

  return { ...reports, stored, requests, errors };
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
  const { snapshotDaily, stored, errors } = await mockPublish(t, { stallWeeklyDates: true });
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

test("the report index is sorted newest first and filters invalid dates", async (t) => {
  const { getReportDates, stored } = await mockPublish(t);
  stored.set("report:dates", [previousDate, date, previousDate, "2026-11-31"]);
  assert.deepEqual(await getReportDates(), [date, previousDate]);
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
