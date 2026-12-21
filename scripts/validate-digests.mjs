#!/usr/bin/env node
/**
 * 校验 content/digest/*.json 与 content/topics.json。
 * 规则见 docs/digest-contract.md；CI 与本地发布脚本都跑这一个文件。
 *
 * 退出码：0 = 全部通过；1 = 有问题（逐条打印）。
 */
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DIGEST_DIR = path.join(ROOT, "content", "digest");
const TOPICS_FILE = path.join(ROOT, "content", "topics.json");
const RE_DATE = /^\d{4}-\d{2}-\d{2}$/;
const RE_KEY = /^[a-z0-9-]+$/;

const problems = [];
const add = (file, msg) => problems.push(`${file}: ${msg}`);

function gitShow(ref, relPath) {
  try {
    return execFileSync("git", ["show", `${ref}:${relPath}`], {
      cwd: ROOT,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
  } catch {
    return null;
  }
}

// ---- topics 词表 ----
const topicKeys = new Set();
try {
  const parsed = JSON.parse(readFileSync(TOPICS_FILE, "utf8"));
  if (!Array.isArray(parsed.topics) || parsed.topics.length === 0) {
    add("content/topics.json", "topics 必须是非空数组");
  }
  for (const t of parsed.topics ?? []) {
    if (!t?.key || !RE_KEY.test(t.key)) add("content/topics.json", `非法 key: ${t?.key}`);
    if (!t?.label) add("content/topics.json", `缺少 label: ${t?.key}`);
    if (!t?.description) add("content/topics.json", `缺少 description: ${t?.key}`);
    if (topicKeys.has(t?.key)) add("content/topics.json", `重复 key: ${t?.key}`);
    topicKeys.add(t?.key);
  }
} catch (error) {
  add("content/topics.json", `无法解析：${error.message}`);
}

// ---- 逐期校验 ----
const baseRef = process.env.DIGEST_BASE_REF || "origin/main";
const strip = (issue) =>
  JSON.stringify({
    ...issue,
    items: (issue.items ?? []).map((item) => {
      const { topics: _topics, ...rest } = item;
      return rest;
    }),
  });

const files = readdirSync(DIGEST_DIR)
  .filter((f) => f.endsWith(".json"))
  .sort();

for (const file of files) {
  const stem = file.replace(/\.json$/, "");
  const raw = readFileSync(path.join(DIGEST_DIR, file), "utf8");
  let issue;
  try {
    issue = JSON.parse(raw);
  } catch (error) {
    add(file, `JSON 解析失败：${error.message}`);
    continue;
  }

  if (!RE_DATE.test(stem)) add(file, "文件名必须是 YYYY-MM-DD.json");
  if (issue.date !== stem) add(file, `date (${issue.date}) 与文件名不一致`);
  if (issue.editorial !== undefined && (typeof issue.editorial !== "string" || !issue.editorial.trim())) {
    add(file, "editorial 必须是非空字符串");
  }

  const items = issue.items;
  if (!Array.isArray(items) || items.length === 0) {
    add(file, "items 必须是非空数组");
    continue;
  }

  items.forEach((item, index) => {
    const at = `items[${index}]`;
    if (item.n !== index + 1) add(file, `${at}.n 必须是 ${index + 1}（实际 ${item.n}）`);
    for (const field of ["title", "summary", "sourceName"]) {
      if (typeof item[field] !== "string" || !item[field].trim()) {
        add(file, `${at}.${field} 不能为空`);
      }
    }
    if (!RE_DATE.test(item.date ?? "")) add(file, `${at}.date 格式应为 YYYY-MM-DD`);

    let url;
    try {
      url = new URL(item.sourceUrl);
    } catch {
      add(file, `${at}.sourceUrl 不是合法 URL`);
    }
    if (url && !/^https?:$/.test(url.protocol)) {
      add(file, `${at}.sourceUrl 必须是 http(s)`);
    }

    if (item.topics !== undefined) {
      if (!Array.isArray(item.topics) || item.topics.length < 1 || item.topics.length > 3) {
        add(file, `${at}.topics 必须是 1–3 个 Topic key`);
      }
      for (const key of item.topics ?? []) {
        if (!topicKeys.has(key)) add(file, `${at}.topics 含未知 Topic：${key}`);
      }
    }
  });

  const canonical = `${JSON.stringify(issue, null, 2)}\n`;
  if (canonical !== raw.replace(/\r\n/g, "\n")) {
    add(file, "格式不规范（需 2 空格缩进 + 结尾换行，保证 diff 可读）");
  }

  const base = gitShow(baseRef, `content/digest/${file}`);
  if (base) {
    let baseIssue;
    try {
      baseIssue = JSON.parse(base);
    } catch {
      baseIssue = null;
    }
    if (baseIssue) {
      const comparableIssue = baseIssue.editorial === undefined ? { ...issue, editorial: undefined } : issue;
      if (strip(baseIssue) !== strip(comparableIssue)) {
        add(file, `已刊发的期数只允许补录 topics 或首次补录 editorial，其余字段必须与 ${baseRef} 一致`);
      }
    }
  } else if (!items.every((item) => Array.isArray(item.topics) && item.topics.length > 0)) {
    add(file, "新刊发的期数必须为每条资讯标注 topics");
  }
}

if (problems.length > 0) {
  console.error(`✗ digest 校验失败（${problems.length} 项）：`);
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}

console.log(`✓ digest 校验通过：${files.length} 期，${topicKeys.size} 个 Topic`);
