import test from "node:test";
import assert from "node:assert/strict";

test("a stalled weekly rollup on a month-end Monday leaves the daily and monthly snapshots intact", async (t) => {
  const env = process.env;
  t.after(() => { process.env = env; });
  process.env = {
    ...env,
    KV_URL: "",
    KV_REST_API_URL: "https://cache.example",
    KV_REST_API_TOKEN: "fixture",
    DEEPSEEK_API_KEY: "fixture",
  };
  const { snapshotDaily } = await import("../lib/reports.ts");
  const date = "2026-11-30";
  const report = { signals: [{ title: "Test", url: "https://example.org", source: "github" }] };
  const writes = [];
  let weekly = true;
  let aborted = false;
  let stallKv = false;
  const errors = t.mock.method(console, "error", () => {});
  const schedule = globalThis.setTimeout;
  t.mock.method(globalThis, "setTimeout", (fn, ms, ...args) =>
    schedule(fn, ms === 25_000 || (stallKv && ms > 25_000) ? 1 : ms, ...args));
  t.mock.method(globalThis, "fetch", async (url, init) => {
    if (url === "https://api.deepseek.com/chat/completions") {
      return new Promise((_, reject) => {
        init.signal.addEventListener("abort", () => {
          aborted = true;
          reject(init.signal.reason);
        });
      });
    }
    const [command, key] = JSON.parse(init.body);
    let result = null;
    if (command === "get") {
      if (key.startsWith("trending:hourly:")) result = report;
      if (key === "report:daily:2026-11-25:ai") result = "weekly input";
      if (key === "report:daily:" + date + ":ai") result = "existing editorial";
      if (key === "report:daily:" + date) result = report;
    } else if (command === "smembers") {
      if (weekly && stallKv) {
        weekly = false;
        return new Promise(() => {});
      }
      result = weekly ? ["2026-11-25"] : [date];
      weekly = false;
    } else if (command === "set" || command === "sadd") {
      writes.push(key);
      result = 1;
    }
    // The KV REST client requests base64 values, including individual set members.
    const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64");
    if (Array.isArray(result)) result = result.map(encode);
    else if (result && command === "get") result = encode(result);
    return Response.json({ result });
  });
  const result = await snapshotDaily(date);
  assert.equal(result.ok, true);
  assert.equal(result.editorial, "skipped");
  assert.equal(aborted, true);
  assert.ok(errors.mock.calls.some(({ arguments: [message] }) => message.includes("ai-summary")));
  assert.ok(writes.includes("report:daily:" + date));
  assert.ok(writes.includes("report:monthly:2026-11"));

  // A hung KV request is outside the DeepSeek timeout. The weekly deadline
  // must still allow the monthly trigger and daily response to finish.
  writes.length = 0;
  weekly = true;
  stallKv = true;
  assert.equal((await snapshotDaily(date)).ok, true);
  assert.ok(errors.mock.calls.some(({ arguments: [, error] }) => error?.message === "Rollup timed out"));
  assert.ok(writes.includes("report:monthly:2026-11"));
});
