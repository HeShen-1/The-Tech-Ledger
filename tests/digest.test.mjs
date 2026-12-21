import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { getAllDigests, getDigest, getDigestDates, getDigestItem } from "../lib/digest.ts";
import { loadReleases } from "../lib/releases.ts";

test("a cold Digest lookup reads one safe path and a warm lookup reuses the archive", (t) => {
  const read = t.mock.method(fs, "readFileSync");
  assert.equal(getDigest("../markets"), null);
  assert.equal(read.mock.callCount(), 0);
  const date = "2026-12-17";
  assert.equal(getDigest(date)?.date, date);
  assert.equal(read.mock.callCount(), 1);
  const issue = getAllDigests().find((digest) => digest.date === date);
  const reads = read.mock.callCount();
  assert.equal(getDigest(date), issue);
  assert.equal(read.mock.callCount(), reads);
});

test("a missing Worker content directory serves the same issues and releases as disk", (t) => {
  const digests = getAllDigests();
  const releases = loadReleases();
  const { date, items } = digests[0];
  const unavailable = () => { throw new Error("no content filesystem"); };
  t.mock.method(fs, "statSync", unavailable);
  t.mock.method(fs, "readdirSync", unavailable);
  t.mock.method(fs, "readFileSync", unavailable);

  assert.deepEqual(getDigestDates(), digests.map((issue) => issue.date));
  assert.deepEqual(getAllDigests(), digests);
  assert.deepEqual(getDigest(date), digests[0]);
  assert.deepEqual(getDigestItem(date, items[0].n), items[0]);
  assert.equal(getDigest("../markets"), null);
  assert.equal(getDigest("1900-01-01"), null);
  assert.deepEqual(loadReleases(), releases);
});

test("empty directory listings and cold empty file reads fall back to bundled content", async (t) => {
  const digests = getAllDigests();
  const releases = loadReleases();
  const cold = await import("../lib/digest.ts?empty-directory");
  t.mock.method(fs, "readdirSync", () => []);
  t.mock.method(fs, "readFileSync", () => "");

  assert.deepEqual(cold.getDigest(digests[0].date), digests[0]);
  assert.deepEqual(cold.getAllDigests(), digests);
  assert.deepEqual(loadReleases(), releases);
});

test("a malformed on-disk issue is not replaced with a stale bundle", async (t) => {
  const cold = await import("../lib/digest.ts?malformed");
  t.mock.method(fs, "readFileSync", () => "{");
  assert.equal(cold.getDigest("2026-12-20"), null);
  assert.throws(() => loadReleases(), /invalid JSON/);
});

test("the digest validator allows the first editorial on a published issue and preserves published content", (t) => {
  const root = fs.mkdtempSync(path.join(tmpdir(), "ledger-digest-validation-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const digestDir = path.join(root, "content", "digest");
  fs.mkdirSync(digestDir, { recursive: true });
  fs.copyFileSync("content/topics.json", path.join(root, "content", "topics.json"));

  const date = "2026-09-15";
  const issue = {
    date,
    items: [{
      n: 1,
      title: "已刊发标题",
      date,
      summary: "已刊发摘要",
      sourceName: "来源",
      sourceUrl: "https://example.com/news/1",
    }],
  };
  const editorial = "补录的每日总结。";
  const write = (value) => fs.writeFileSync(path.join(digestDir, `${date}.json`), `${JSON.stringify(value, null, 2)}\n`);
  const git = (...args) => execFileSync("git", args, { cwd: root });
  const commit = () => {
    git("add", "content");
    git("-c", "user.name=Digest Test", "-c", "user.email=digest-test@example.com", "commit", "--quiet", "-m", "Publish issue");
  };
  const validate = (value) => {
    write(value);
    return spawnSync(process.execPath, [path.resolve("scripts/validate-digests.mjs")], {
      cwd: root,
      env: { ...process.env, DIGEST_BASE_REF: "HEAD" },
      encoding: "utf8",
    });
  };
  const assertRejected = (value, message) => {
    const result = validate(value);
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, message);
  };

  git("init", "--quiet");
  write(issue);
  commit();

  assertRejected({ ...issue, editorial: " \n " }, /editorial 必须是非空字符串/);
  assertRejected({ ...issue, editorial, items: [{ ...issue.items[0], title: "改动标题" }] }, /已刊发的期数/);
  assertRejected({ ...issue, editorial, date: "2026-09-16" }, /已刊发的期数/);

  const backfilledIssue = { ...issue, editorial };
  const result = validate(backfilledIssue);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /digest 校验通过：1 期/);
  commit();

  assertRejected({ ...backfilledIssue, editorial: "改写后的总结" }, /已刊发的期数/);
  assertRejected(issue, /已刊发的期数/);
});

test("the Markdown converter adds optional editorial paragraphs without changing Digest Items", (t) => {
  const root = fs.mkdtempSync(path.join(tmpdir(), "ledger-digest-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const input = path.join(root, "digest.md");
  const date = "2026-12-21";
  const heading = `# AI行业资讯摘要（${date}）\n\n`;
  const items = [1, 2].map((n) => `## 资讯${n}
**标题**：新闻 ${n}
**发布时间**：${date}
**摘要**：摘要 ${n}
**来源**：[来源](https://example.com/news/${n})
**主题**：llm, agents`).join("\n\n");
  const convert = (section = "") => {
    fs.writeFileSync(input, heading + section + items);
    assert.equal(execFileSync("python3", ["scripts/md2digest.py", input, root, "--print-date"], {
      encoding: "utf8",
    }), `${date}\n`);
    return JSON.parse(fs.readFileSync(path.join(root, "content", "digest", `${date}.json`), "utf8"));
  };

  const issue = convert();
  assert.deepEqual(Object.keys(issue), ["date", "items"]);
  assert.deepEqual(issue.items.map(({ n, title }) => [n, title]), [[1, "新闻 1"], [2, "新闻 2"]]);
  assert.deepEqual(convert("## 今日总结\n  \n\n"), issue);
  const editorial = "第一段。\n\n第二段。\n\n- 一条观察\n- 另一条观察";
  for (const name of ["今日总结", "每日总结", "总结报告", "编辑社论"]) {
    assert.deepEqual(convert(`## ${name}\n\n  第一段。  \n \n\n 第二段。\n\n- 一条观察\n- 另一条观察\n\n`), {
      ...issue,
      editorial,
    });
  }

  fs.mkdirSync(path.join(root, "content", "releases"));
  execFileSync(process.execPath, [path.resolve("scripts/generate-content-bundles.mjs")], { cwd: root });
  fs.copyFileSync("lib/digest.ts", path.join(root, "lib", "digest.ts"));
  fs.rmSync(path.join(root, "content", "digest"), { recursive: true });
  const output = execFileSync(process.execPath, ["--input-type=module", "-e", `
    import { getDigest, getDigestEditorialDates } from "./lib/digest.ts";
    const date = process.argv[1];
    process.stdout.write(JSON.stringify([getDigest(date), getDigestEditorialDates()]));
  `, date], { cwd: root, encoding: "utf8" });
  assert.deepEqual(JSON.parse(output), [{ ...issue, editorial }, [date]]);
});
