// Run after next build. Keep the pre-build *.test.mjs suite independent of .next.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, resolve } from "node:path";
import { after, before, describe, test } from "node:test";

const { routes } = JSON.parse(readFileSync(".next/prerender-manifest.json", "utf8"));
const digestFiles = readdirSync("content/digest")
  .filter((name) => name.endsWith(".json"))
  .map((name) => `content/digest/${name}`);

test("the build contains exactly one detail page per published Digest Item", () => {
  const expected = [];
  for (const file of digestFiles) {
    const { date, items } = JSON.parse(readFileSync(file, "utf8"));
    assert.equal(file, `content/digest/${date}.json`);
    for (const { n } of items) expected.push(`/digest/${date}/${n}`);
  }
  assert.ok(expected.length > 0);
  const actual = new Set(Object.keys(routes).filter((path) => path.startsWith("/digest/")));
  for (const path of expected) {
    assert.ok(actual.delete(path), `Missing or duplicate detail route: ${path}`);
    const html = statSync(`.next/server/app${path}.html`);
    assert.ok(html.isFile() && html.size > 0, `Empty HTML for ${path}`);
  }
  assert.deepEqual([...actual], [], "Unexpected detail routes");
});

// Resolve route groups and server entries from this build, including ISR readers.
const appRoutes = JSON.parse(readFileSync(".next/app-path-routes-manifest.json", "utf8"));
const appPaths = JSON.parse(readFileSync(".next/server/app-paths-manifest.json", "utf8"));
for (const route of ["/", "/en", "/news", "/en/news", "/reports/[date]", "/api/reports/snapshot"]) {
  test(`${route} traces every published Digest Issue`, () => {
    const key = Object.keys(appRoutes).find((key) => appRoutes[key] === route);
    assert.ok(key && appPaths[key], `Missing server entry for ${route}`);
    const trace = resolve(".next/server", `${appPaths[key]}.nft.json`);
    const { files } = JSON.parse(readFileSync(trace, "utf8"));
    const traced = new Set(files.map((file) => resolve(dirname(trace), file)));
    for (const file of digestFiles) {
      assert.ok(traced.has(resolve(file)), `${route} trace missing ${file}`);
    }
  });
}

for (const path of ["/", "/en", "/signals", "/en/signals"]) {
  test(`${path} revalidates hourly`, () => {
    assert.equal(routes[path]?.initialRevalidateSeconds, 3600);
  });
}

// Inspect the actual server-rendered nav link, not metadata or hydration data.
function toggleHref(html) {
  const nav = html.match(/<nav\b[^>]*>([\s\S]*?)<\/nav>/)?.[1];
  const toggle = nav?.match(/<a\b[^>]*aria-label="Switch to [^"]+"[^>]*>/)?.[0];
  return toggle?.match(/\bhref="([^"]+)"/)?.[1].replaceAll("&amp;", "&");
}

for (const [path, target] of [["/releases", "/en/releases"], ["/en/releases", "/releases"]]) {
  test(`${path} stays statically generated with a language link`, () => {
    assert.equal(routes[path]?.initialRevalidateSeconds, false);
    assert.equal(toggleHref(readFileSync(`.next/server/app${path}.html`, "utf8")), target);
  });
}

describe("production HTTP", () => {
  const hostname = "127.0.0.1";
  const server = createServer();
  const secret = randomUUID();
  let app;
  let origin;

  before(async () => {
    // The test runner isolates this file. Override local credentials before Next loads env files.
    Object.assign(process.env, {
      NODE_ENV: "production",
      NEXT_TELEMETRY_DISABLED: "1",
      CRON_SECRET: secret,
      REFRESH_TOKEN: randomUUID(),
      DEEPSEEK_API_KEY: "",
      KV_URL: "",
      KV_REST_API_URL: "",
      KV_REST_API_TOKEN: "",
    });
    const { default: next } = await import("next");
    server.listen(0, hostname);
    await once(server, "listening");
    const { port } = server.address();
    origin = `http://${hostname}:${port}`;
    app = next({ dev: false, hostname, port });
    await app.prepare();
    server.on("request", app.getRequestHandler());
  });

  after(async () => {
    server.close();
    server.closeAllConnections();
    await app?.close();
  });

  async function request(path, options) {
    const response = await fetch(origin + path, {
      ...options,
      redirect: "manual",
      signal: AbortSignal.timeout(5000),
    });
    return { status: response.status, headers: response.headers, body: await response.text() };
  }

  // Change just the final digit to exercise the equal-length comparison.
  const wrong = secret.slice(0, -1) + (secret.endsWith("0") ? "1" : "0");
  const leapDay = "2024-02-29";
  for (const method of ["GET", "POST"]) {
    for (const [scenario, token, date, status, body] of [
      ["requires authorization", null, null, 401, { error: "Unauthorized" }],
      ["rejects an incorrect bearer", wrong, null, 401, { error: "Unauthorized" }],
      ["rejects an invalid date after authorization", secret, "2025-02-29", 400, { error: "Invalid date" }],
      ["reports unavailable KV after authorization", secret, leapDay, 503, {
        ok: false, key: leapDay, digestFound: false, editorial: "unset",
      }],
    ]) {
      test(`${method} snapshot ${scenario}`, async () => {
        const response = await request(`/api/reports/snapshot${date ? `?date=${date}` : ""}`, {
          method,
          headers: token ? { authorization: `Bearer ${token}` } : {},
        });
        assert.equal(response.status, status);
        assert.deepEqual(JSON.parse(response.body), body);
      });
    }
  }

  for (const path of [
    "/reports/not-a-date",
    "/reports/2025-02-29",
    "/reports/weekly/2025-W53",
    "/reports/monthly/2025-13",
  ]) {
    test(`${path} returns an HTTP 404 before streaming`, async () => {
      assert.equal((await request(path)).status, 404);
    });
  }

  const query = "?date=2025-01-01&source=IT%E4%B9%8B%E5%AE%B6&q=a%2Bb+%26+c";
  for (const [path, locale, lang, otherLocale, target] of [
    ["/news", "zh", "zh-CN", "en", "/en/news"],
    ["/en/news", "en", "en", "zh", "/news"],
  ]) {
    test(`${path} honors the ${otherLocale} cookie without changing the query`, async () => {
      const response = await request(path + query, { headers: { cookie: `ledger-lang=${otherLocale}` } });
      assert.equal(response.status, 307);
      const location = response.headers.get("location");
      assert.ok(location);
      assert.equal(new URL(location, origin).href, origin + target + query);
    });

    for (const [scenario, headers] of [
      ["a first visit", { "accept-language": otherLocale }],
      ["a matching cookie", { cookie: `ledger-lang=${locale}` }],
    ]) {
      test(`${path} serves the requested edition on ${scenario}`, async () => {
        const response = await request(path + query, { headers });
        assert.equal(response.status, 200);
        assert.equal(response.body.match(/<html\b[^>]*\slang="([^"]+)"/i)?.[1], lang);
        assert.equal(toggleHref(response.body), target + query);
      });
    }
  }
});
