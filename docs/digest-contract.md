# Digest contract

What the daily digest producer must emit, and what this repo enforces before a **Publish**. The producer runs outside this repository; this file is the boundary between it and the ledger.

## 1. Markdown input

The producer emits one markdown file per day, in exactly this shape:

```markdown
# AI行业资讯摘要（YYYY-MM-DD）
> 汇总AI领域近期行业动态、技术进展与产业新闻

## 今日总结
Bot: 新闻摘要撰写的当日社论，可包含 [原始来源](https://example.com/article) 链接。

社论的第二段。

## 资讯1
**标题**：xxx
**发布时间**：YYYY-MM-DD
**摘要**：xxx
**来源**：[来源名称](https://example.com/article)
**主题**：llm, agents

## 资讯2
...
```

Rules the converter relies on:

- The H1 line is `# AI行业资讯摘要（YYYY-MM-DD）` and supplies the issue date. Half-width or full-width parentheses both parse.
- The optional `## 今日总结` section goes before `## 资讯1`. `## 每日总结`, `## 总结报告`, and `## 编辑社论` are also accepted. Separate editorial paragraphs with blank lines. Simple `- ` lists and Markdown links are supported.
- Each other `## ` line starts a **Digest Item**. Item order in the file becomes `n`, starting at 1.
- The five `**字段**：` lines are matched by label, not position, and only the first occurrence inside an item counts.
- `**来源**` must be a markdown link whose URL starts with `http://` or `https://`.
- `**主题**` is a comma-separated list of **Topic** keys. Required for new issues.
- Within a Digest Item, blank lines and lines outside the five labeled fields are ignored.

## 2. JSON output

`content/digest/YYYY-MM-DD.json`:

```json
{
  "date": "YYYY-MM-DD",
  "items": [
    {
      "n": 1,
      "title": "string",
      "date": "YYYY-MM-DD",
      "summary": "string",
      "sourceName": "string",
      "sourceUrl": "https://...",
      "topics": ["llm", "agents"]
    }
  ],
  "editorial": "第一段。\n\n第二段。"
}
```

- `date` equals the filename stem, always.
- `n` is contiguous from 1 with no gaps and no duplicates.
- `topics` contains 1–3 keys, each present in `content/topics.json`. Unknown keys are rejected, not dropped.
- `editorial` is a non-empty string, included only when the summary section contains text. It appears in the daily **Report** even when no Signal Snapshot exists. Bot-authored daily editorials require no DeepSeek key.
- Field order is fixed as above and output is UTF-8 with two-space indentation and a trailing newline, so diffs stay reviewable.

## 3. Topics vocabulary

`content/topics.json` is the only allowed vocabulary. The producer must not invent keys; adding a **Topic** is a reviewed change to that file, in a PR, before any issue uses it.

## 4. Enforcement

Run it locally before opening a PR (the publish script does this automatically when Node is present):

```bash
npm run validate:digest
```

CI validates every `content/digest/*.json` on every PR:

- filename matches `\d{4}-\d{2}-\d{2}` and equals `date`;
- `items` is non-empty; `n` is contiguous from 1;
- `editorial`, when present, is a non-empty string after trimming;
- `title`, `date`, `summary`, `sourceName` are non-empty strings; `date` matches `\d{4}-\d{2}-\d{2}`;
- `sourceUrl` parses as an absolute `http(s)` URL;
- every `topics` entry exists in `content/topics.json`;
- an issue that already exists on `main` may only gain `topics` — every other field must be byte-identical (see ADR-0004).

A PR that fails any rule cannot merge, which means a broken issue cannot reach `main` or the deployed site.
