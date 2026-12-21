#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""把标准日报 markdown 转成 content/digest/YYYY-MM-DD.json。

输入格式（新闻摘要智能体的固定输出，见 docs/digest-contract.md）：

    # AI行业资讯摘要（YYYY-MM-DD）
    > 汇总AI领域近期行业动态、技术进展与产业新闻

    ## 资讯1
    **标题**：xxx
    **发布时间**：YYYY-MM-DD
    **摘要**：xxx
    **来源**：[来源名称](https://xxx)
    **主题**：llm, agents

用法:
    python3 scripts/md2digest.py <digest.md> [repo_root] [--print-date]

    --print-date  只把期数日期打到 stdout，供发布脚本捕获
"""
import json
import re
import sys
from pathlib import Path

RE_DAY = re.compile(r"^#\s*AI行业资讯摘要[（(](\d{4}-\d{2}-\d{2})[)）]")
RE_ITEM_HEADING = re.compile(r"^##\s+资讯\d+\b")
EDITORIAL_HEADINGS = {"## 今日总结", "## 每日总结", "## 总结报告", "## 编辑社论"}
RE_TITLE = re.compile(r"^\*\*标题\*\*[：:]\s*(.+)$")
RE_DATE = re.compile(r"^\*\*发布时间\*\*[：:]\s*(.+)$")
RE_SUMMARY = re.compile(r"^\*\*摘要\*\*[：:]\s*(.+)$")
RE_SOURCE = re.compile(r"^\*\*来源\*\*[：:]\s*\[([^\]]+)\]\((https?://[^)\s]+)\)")
RE_TOPICS = re.compile(r"^\*\*主题\*\*[：:]\s*(.+)$")


def convert(md_text: str) -> dict:
    day = None
    items = []
    cur = None
    editorial_lines = []
    reading_editorial = False
    seen_item_heading = False

    def flush():
        nonlocal cur
        if cur is not None:
            items.append(cur)
            cur = None

    for line in md_text.splitlines():
        s = line.strip()
        if s.startswith("## "):
            reading_editorial = not seen_item_heading and s in EDITORIAL_HEADINGS
            if reading_editorial:
                flush()
                continue
            if RE_ITEM_HEADING.match(s):
                seen_item_heading = True
        if reading_editorial:
            editorial_lines.append(s)
            continue
        if not s:
            continue
        m = RE_DAY.match(s)
        if m:
            day = m.group(1)
            continue
        if s.startswith("## "):
            flush()
            cur = {
                "n": 0,
                "title": "",
                "date": "",
                "summary": "",
                "sourceName": "",
                "sourceUrl": "",
                "topics": [],
            }
            continue
        if cur is None:
            continue
        for key, rx in (("title", RE_TITLE), ("date", RE_DATE), ("summary", RE_SUMMARY)):
            m = rx.match(s)
            if m and not cur[key]:
                cur[key] = m.group(1).strip()
        m = RE_SOURCE.match(s)
        if m:
            cur["sourceName"] = m.group(1).strip()
            cur["sourceUrl"] = m.group(2).strip()
        m = RE_TOPICS.match(s)
        if m and not cur["topics"]:
            cur["topics"] = [
                t.strip().lower() for t in re.split(r"[,，]", m.group(1)) if t.strip()
            ]
    flush()

    for i, it in enumerate(items, 1):
        it["n"] = i

    if day is None:
        day = max((it["date"] for it in items), default=None)

    issue = {"date": day, "items": items}
    editorial = re.sub(r"\n{3,}", "\n\n", "\n".join(editorial_lines).strip())
    if editorial:
        issue["editorial"] = editorial
    return issue


def main() -> int:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    print_date_only = "--print-date" in sys.argv
    if not args:
        print(__doc__, file=sys.stderr)
        return 1
    md_path = Path(args[0])
    repo_root = Path(args[1]) if len(args) > 1 else Path(__file__).resolve().parent.parent

    data = convert(md_path.read_text(encoding="utf-8"))

    problems = []
    if not data["date"] or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", data["date"] or ""):
        problems.append("无法识别期数日期（首行应为 # AI行业资讯摘要（YYYY-MM-DD））")
    if not data["items"]:
        problems.append("未解析到任何资讯条目")
    for it in data["items"]:
        if not it["title"]:
            problems.append(f"条目{it['n']}缺少标题")
        if not it["date"]:
            problems.append(f"条目{it['n']}缺少发布时间")
        if not it["summary"]:
            problems.append(f"条目{it['n']}缺少摘要")
        if not it["sourceUrl"]:
            problems.append(f"条目{it['n']}缺少来源URL")
        if not it["topics"]:
            problems.append(f"条目{it['n']}缺少主题（**主题**：llm, agents）")
        elif len(it["topics"]) > 3:
            problems.append(f"条目{it['n']}主题过多（最多 3 个）")
    if problems:
        for p in problems:
            print(f"错误：{p}", file=sys.stderr)
        return 1

    out_dir = repo_root / "content" / "digest"
    out_dir.mkdir(parents=True, exist_ok=True)
    out = out_dir / f"{data['date']}.json"
    out.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    if print_date_only:
        print(data["date"])
    else:
        print(f"已生成 {out}（{len(data['items'])} 条）")
    return 0


if __name__ == "__main__":
    sys.exit(main())
