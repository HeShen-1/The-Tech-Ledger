import test from "node:test";
import assert from "node:assert/strict";
import { digestResponse } from "../lib/digest-assets.ts";

const config = { prefix: "/_ledger/test-build", headers: { "X-Frame-Options": "DENY" } };
const fallback = new Response(null, { status: 404 });
const render = async () => fallback;
const path = "/digest/2026-01-01/7";
const request = (url, init) => new Request("https://example.org" + url, init);

test("only canonical public HTML uses the current build and headers, independent of query or language", async () => {
  const assets = {
    async fetch(url) {
      assert.equal(String(url), "https://example.org/_ledger/test-build" + path + ".html");
      return new Response("<main>Article</main>", { headers: { "Content-Type": "text/html", "Cache-Control": "immutable" } });
    },
  };
  for (const method of ["GET", "HEAD"]) {
    const res = await digestResponse(request(path + "?q=example", {
      method, headers: { accept: "text/html", cookie: "ledger-lang=en" },
    }), assets, config, assert.fail);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("X-Frame-Options"), "DENY");
    assert.equal(res.headers.get("Cache-Control"), "no-store");
    assert.match(res.headers.get("Vary"), /RSC/i);
    assert.equal(await res.text(), method === "HEAD" ? "" : "<main>Article</main>");
  }
});

test("Flight traffic, alternative representations and unrelated paths stay with Next", async () => {
  const assets = { fetch: assert.fail };
  for (const headers of [
    { RSC: "1" }, { accept: "text/x-component" }, { "next-router-state-tree": "[]" },
    { "next-router-prefetch": "1" }, { "next-router-segment-prefetch": "/_tree" },
    { "next-action": "action" }, { accept: "application/json" },
  ]) {
    assert.equal(await digestResponse(request(path, { headers }), assets, config, render), fallback);
  }
  for (const url of ["/", "/news", "/en" + path, path + ".html", path + ".rsc", path + "/",
    path + "?_rsc=1", path + "?_rsc", "/digest/2026-01-01/0", "/digest/2026-01-01/1.5"]) {
    assert.equal(await digestResponse(request(url), assets, config, render), fallback);
  }
  assert.equal(await digestResponse(request(path, { method: "POST" }), assets, config, render), fallback);
});

test("internal assets cannot be fetched directly and a missing article falls through to the real 404", async () => {
  const hidden = await digestResponse(request("/_ledger/previous" + path + ".html"), {}, config, assert.fail);
  assert.equal(hidden.status, 404);
  const assets = { fetch: async () => new Response(null, { status: 404 }) };
  assert.equal(await digestResponse(request(path), assets, config, render), fallback);
});

test("a successful Flight response cannot outlive a correction, unrelated routes and errors are untouched", async () => {
  const headers = { "Cache-Control": "s-maxage=31536000", "Content-Type": "text/x-component", Vary: "RSC" };
  const flight = new Response("flight", { headers });
  const assets = { fetch: assert.fail };
  const req = request(path, { headers: { RSC: "1" } });
  const res = await digestResponse(req, assets, config, async () => flight);
  assert.equal(res.headers.get("cache-control"), "no-store");
  assert.equal(res.headers.get("content-type"), "text/x-component");
  assert.equal(res.headers.get("vary"), "RSC");
  assert.equal(await res.text(), "flight");
  const other = new Response("news", { headers });
  assert.equal(await digestResponse(request("/news"), assets, config, async () => other), other);
  for (const status of [307, 404, 500]) {
    const response = new Response(null, { status });
    assert.equal(await digestResponse(req, assets, config, async () => response), response);
  }
});
