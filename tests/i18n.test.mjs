import test from "node:test";
import assert from "node:assert/strict";
import {
  MIRRORED_BASES,
  basePathFromPathname,
  counterpartHref,
  isLocale,
  localeFromPathname,
  localizedHref,
  otherLocale,
  preferenceTarget,
} from "../lib/i18n.ts";
import { bilingualAlternates } from "../lib/hreflang.ts";

/**
 * Bilingual chrome tests.
 *
 * The English mirror is additive: seven chrome-heavy routes live under `/en`,
 * Chinese keeps the bare URLs, and detail pages have no counterpart. These
 * assertions pin the toggle mapping (both directions and back), the remembered
 * preference rule, and the hreflang pair every mirrored page emits.
 */

test("every mirrored base resolves to its counterpart in both directions", () => {
  assert.equal(MIRRORED_BASES.length, 7);

  for (const base of MIRRORED_BASES) {
    const zh = localizedHref("zh", base);
    const en = localizedHref("en", base);

    assert.equal(zh, base, "Chinese keeps the bare URL");
    assert.equal(en, base === "/" ? "/en" : `/en${base}`);
    assert.equal(counterpartHref(zh), en);
    assert.equal(counterpartHref(en), zh);
    assert.equal(basePathFromPathname(zh), base);
    assert.equal(basePathFromPathname(en), base);
    assert.equal(localeFromPathname(zh), "zh");
    assert.equal(localeFromPathname(en), "en");
  }
});

test("trailing slashes and prefix look-alikes do not break the mapping", () => {
  assert.equal(counterpartHref("/news/"), "/en/news");
  assert.equal(counterpartHref("/en/news/"), "/news");
  assert.equal(counterpartHref("/en/"), "/");
  assert.equal(localeFromPathname("/enigma"), "zh");
  assert.equal(basePathFromPathname("/enigma"), null);
});

test("detail pages have no counterpart, so the toggle disappears there", () => {
  for (const path of [
    "/digest/2026-11-29/1",
    "/reports/2026-11-29",
    "/reports/weekly/2026-W48",
    "/reports/monthly/2026-11",
    "/en/pricing",
  ]) {
    assert.equal(counterpartHref(path), null, path);
    assert.equal(basePathFromPathname(path), null, path);
  }
});

test("the remembered preference only moves mirrored routes", () => {
  assert.equal(otherLocale("zh"), "en");
  assert.equal(otherLocale("en"), "zh");
  assert.equal(isLocale("zh"), true);
  assert.equal(isLocale("fr"), false);

  // First visit (no preference) never redirects — that is the middleware's contract.
  assert.equal(preferenceTarget("/news", "zh"), null);
  assert.equal(preferenceTarget("/news", "en"), "/en/news");
  assert.equal(preferenceTarget("/en/news", "zh"), "/news");
  assert.equal(preferenceTarget("/en", "en"), null);
  assert.equal(preferenceTarget("/", "en"), "/en");
  // Chinese-only detail pages stay put whatever the preference says.
  assert.equal(preferenceTarget("/digest/2026-11-29/1", "en"), null);
  assert.equal(preferenceTarget("/reports/2026-11-29", "en"), null);
});

test("every mirrored pair emits matching hreflang alternates", () => {
  for (const base of MIRRORED_BASES) {
    const zh = bilingualAlternates("zh", base);
    const en = bilingualAlternates("en", base);
    const zhHref = localizedHref("zh", base);
    const enHref = localizedHref("en", base);

    assert.equal(zh.canonical, zhHref);
    assert.equal(en.canonical, enHref);
    assert.deepEqual(zh.languages, {
      "zh-CN": zhHref,
      en: enHref,
      "x-default": zhHref,
    });
    assert.deepEqual(en.languages, zh.languages);
    assert.equal(zh.types["application/rss+xml"], "/feed/digest.xml");
    assert.deepEqual(zh.types, en.types);
  }
});

test("filtered news views keep the same query string on both sides", () => {
  const alternates = bilingualAlternates("en", "/news", {
    query: "date=2026-11-29&source=OpenAI",
  });
  assert.equal(alternates.canonical, "/en/news?date=2026-11-29&source=OpenAI");
  assert.equal(alternates.languages["zh-CN"], "/news?date=2026-11-29&source=OpenAI");
  assert.equal(alternates.languages.en, "/en/news?date=2026-11-29&source=OpenAI");
  assert.equal(
    alternates.languages["x-default"],
    "/news?date=2026-11-29&source=OpenAI",
  );

  const withoutFeed = bilingualAlternates("zh", "/about", { includeFeed: false });
  assert.equal(withoutFeed.types, undefined);
});
