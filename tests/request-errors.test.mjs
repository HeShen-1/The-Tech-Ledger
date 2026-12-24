import test from "node:test";
import assert from "node:assert/strict";
import { observeRequest, onRequestError, installErrorFilter, recordRouteError } from "../lib/request-errors.ts";

const version = "e3473942-6509-467a-8c6c-d70762062120";
const req = new Request("https://example.org/news?date=PRIVATE", {
  headers: { rsc: "1", "next-router-prefetch": "1", cookie: "PRIVATE", "cf-ray": "abc1234567890123-LHR" },
});
const failure = Object.assign(new TypeError("PRIVATE"), { digest: "331" });
failure.stack = "TypeError: PRIVATE\n    at PRIVATE (/PRIVATE/handler.mjs:64:51)\n    at PRIVATE (https://PRIVATE/x?PRIVATE:22:10)";
const context = { routeType: "render", renderSource: "react-server-components" };

test("one redacted diagnostic per concurrent Worker request, preserving the returned 500", async t => {
  const log = t.mock.method(console, "error", () => {});
  const restore = installErrorFilter();
  t.after(restore);
  const response = new Response("PRIVATE", { status: 500, headers: { "x-test": "preserved" } });
  const [returned] = await Promise.all([
    observeRequest(req, version, async () => {
      await Promise.resolve();
      console.error(failure);
      onRequestError(failure, {}, context);
      onRequestError(failure, {}, context);
      return response;
    }),
    observeRequest(new Request("https://example.org/PRIVATE"), "PRIVATE", async () => response),
  ]);
  assert.equal(returned, response);
  assert.equal(await returned.text(), "PRIVATE");
  assert.equal(log.mock.calls.length, 2);
  const entries = log.mock.calls.map(call => JSON.parse(call.arguments[0]));
  assert.doesNotMatch(JSON.stringify(entries), /PRIVATE|LHR/);
  const render = entries.find(e => e.route === "/news");
  assert.equal(render.type, "rsc-prefetch");
  assert.equal(render.version, version);
  assert.equal(render.id, "abc1234567890123");
  assert.equal(render.error, "TypeError");
  assert.deepEqual(render.stack, ["handler.mjs:64:51"]);
  assert.equal(render.status, 500);
  assert.equal(render.phase, "react-server-components");
  assert.equal(entries.find(e => e.route === "unknown").phase, "response");
});

test("normal responses, redirects and 404s stay silent, and a thrown failure is rethrown unchanged", async t => {
  const log = t.mock.method(console, "error", () => {});
  for (const status of [200, 307, 404]) {
    await observeRequest(req, version, async () => new Response(null, { status }));
  }
  assert.equal(log.mock.calls.length, 0);
  await assert.rejects(observeRequest(req, version, async () => { throw failure; }), e => e === failure);
  assert.equal(log.mock.calls.length, 1);
  assert.equal(JSON.parse(log.mock.calls[0].arguments[0]).phase, "worker");
});

test("late errors on an already streaming response retain their actual status and template", async t => {
  const log = t.mock.method(console, "error", () => {});
  let late;
  await observeRequest(new Request("https://example.org/digest/PRIVATE/PRIVATE"), undefined, async () => {
    late = new Promise(resolve => setImmediate(() => {
      onRequestError(failure, {}, context);
      resolve();
    }));
    return new Response("ok");
  });
  await late;
  assert.equal(log.mock.calls.length, 1);
  const event = JSON.parse(log.mock.calls[0].arguments[0]);
  assert.equal(event.status, 200);
  assert.equal(event.route, "/digest/[date]/[n]");
  assert.doesNotMatch(JSON.stringify(event), /PRIVATE/);
});

test("a caught API error supersedes the status-only fallback and unrelated logs pass through", async t => {
  const log = t.mock.method(console, "error", () => {});
  t.after(installErrorFilter());
  const request = new Request("https://example.org/api/reports/PRIVATE?token=PRIVATE");
  await observeRequest(request, version, async () => {
    recordRouteError(request, failure);
    return new Response(null, { status: 500 });
  });
  console.error("other log");
  assert.equal(log.mock.calls.length, 2);
  const entry = JSON.parse(log.mock.calls[0].arguments[0]);
  assert.equal(entry.route, "/api/reports/[date]");
  assert.equal(entry.error, "TypeError");
  assert.equal(entry.status, 500);
  assert.equal(log.mock.calls[1].arguments[0], "other log");
});

test("standalone Next reports a render error without guessing its version or final status", t => {
  const log = t.mock.method(console, "error", () => {});
  t.after(installErrorFilter());
  console.error("⨯", failure);
  onRequestError(failure, { path: "/en/news?q=PRIVATE", headers: { accept: "text/html" } }, context);
  assert.equal(log.mock.calls.length, 1);
  const entry = JSON.parse(log.mock.calls[0].arguments[0]);
  assert.equal(entry.version, "unknown");
  assert.equal(entry.status, null);
  assert.equal(entry.type, "html");
  assert.equal(entry.route, "/en/news");
  assert.doesNotMatch(JSON.stringify(entry), /PRIVATE/);
});
