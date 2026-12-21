import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  decodeEntities,
  parseArxivFeed,
  parseGitHubTrending,
  parseHuggingFaceModels,
} from "../lib/sources/parsers.ts";

const fixture = (name) =>
  readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8");
const json = (name) => JSON.parse(fixture(name));

const FETCHED_AT = "2026-11-29T12:00:00.000Z";

test("decodeEntities handles named and numeric entities", () => {
  assert.equal(decodeEntities("A &amp; B &lt;C&gt; &#39;d&#39; &#x2F;"),
    "A & B <C> 'd' /");
});

test("decodeEntities preserves out-of-range code points and isolated surrogates", () => {
  const invalid = "&#1114112; &#x110000; &#55296; &#xDFFF; &#99999999999999999;";
  assert.equal(decodeEntities(invalid), invalid);
  assert.equal(decodeEntities("&#0;&#x10FFFF;&#128512;"), "\0\u{10ffff}\u{1f600}");
});

test("GitHub Trending tolerates article attributes and extra classes", () => {
  const html = '<article id="row" class="repo Box-row featured" data-id="1">' +
    '<h2><a href="/org/project">Project</a></h2></article>';
  const [repo] = parseGitHubTrending(html, FETCHED_AT);
  assert.equal(repo.title, "org/project");
  assert.equal(repo.metricLabel, "trending today");
});

test("GitHub Trending HTML yields real repositories with a metric", () => {
  const signals = parseGitHubTrending(fixture("github-trending.html"), FETCHED_AT);

  assert.equal(signals.length, 3, "skips the promoted article with no repository");
  assert.deepEqual(
    signals.map((signal) => signal.title),
    ["elementalsouls/Claude-BugHunter", "obra/superpowers", "HKUDS/CLI-Anything"],
  );
  assert.equal(signals[0].url, "https://github.com/elementalsouls/Claude-BugHunter");
  assert.equal(signals[0].source, "github");
  assert.equal(signals[0].score, 1219);
  assert.equal(signals[0].category, "Python");
  assert.equal(signals[0].metricLabel, "1,219 stars today");
  assert.match(signals[0].summary ?? "", /red-team work/);
  assert.equal(signals[0].timestamp, FETCHED_AT);

  // &amp; is decoded, inline links are stripped
  assert.match(signals[1].summary ?? "", /framework & software development/);
  assert.doesNotMatch(signals[2].summary ?? "", /<a /);
  assert.match(signals[2].summary ?? "", /CLI-Hub/);
});

test("GitHub Trending returns nothing instead of inventing rows when the markup changes", () => {
  assert.deepEqual(parseGitHubTrending("<html><body>rate limited</body></html>", FETCHED_AT), []);
});

test("arXiv Atom feed yields papers with versionless abstract links", () => {
  const signals = parseArxivFeed(fixture("arxiv-response.xml"), FETCHED_AT);

  assert.equal(signals.length, 3, "skips the entry that is not an arXiv abstract");
  assert.equal(signals[0].source, "arxiv");
  assert.equal(signals[0].url, "https://arxiv.org/abs/2611.34942");
  assert.equal(signals[0].category, "cs.NI");
  assert.equal(signals[0].timestamp, "2026-11-25T18:59:57.000Z");
  assert.match(signals[0].metricLabel ?? "", /#1 newest/);
  assert.match(signals[0].summary ?? "", /autoencoder/);

  // XML entities decode; version suffix is stripped from the second paper too
  assert.equal(signals[2].url, "https://arxiv.org/abs/2611.34900");
  assert.match(signals[2].title, /sparse attention & long-context recall/);
});

test("Hugging Face models yield trending models and skip private ones", () => {
  const signals = parseHuggingFaceModels(json("huggingface-models.json"), FETCHED_AT);

  assert.deepEqual(
    signals.map((signal) => signal.title),
    [
      "thinkingmachines/Inkling-2-Mini",
      "Qwen/Qwen4-Coder-32B-Instruct",
      "legacy/untitled-model",
    ],
  );
  assert.equal(signals[0].source, "huggingface");
  assert.equal(signals[0].url, "https://huggingface.co/thinkingmachines/Inkling-2-Mini");
  assert.equal(signals[0].score, 772.5);
  assert.equal(signals[0].category, "image-text-to-text");
  assert.equal(signals[0].timestamp, FETCHED_AT);
  assert.equal(signals[0].metricLabel, "772.5 trending");
  assert.match(signals[0].summary ?? "", /211,843 downloads/);
  assert.match(signals[0].summary ?? "", /6,668 likes/);

  // falls back to likes when trendingScore is absent
  assert.equal(signals[2].score, 88);
  assert.equal(signals[2].timestamp, FETCHED_AT);
});
