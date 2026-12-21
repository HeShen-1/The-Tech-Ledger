#!/usr/bin/env bash
# 把一期日报 markdown 变成 content/digest/<date>.json，并以 PR 形式提交（不直推 main）。
#
# 流程：转换到临时目录 → 阻止同日重复刊发 → 建 digest/<date> 分支 → 落盘 → 校验
#       → 提交 → 推送 → 开 PR（CI 通过后由 digest-auto-merge 自动合并）。
# 任一步失败都会回到原分支并清掉未提交的产物，不会在 main 上留下半提交。
#
# 用法: publish-digest.sh <digest.md>
# 环境变量：
#   DIGEST_REPO_DIR   目标日报仓库目录（默认当前代码仓；设为私有内容库目录即可把日报发到私有库）
#   GH_TOKEN          GitHub token（首选）
#   GH_TOKEN_FILE     token 文件路径（默认 <repo>/.ai-news-github-token）
#   FORCE_REPUBLISH   设为 1 才允许覆盖已刊发的同日 JSON（默认禁止）
#   ISSUE_KEY         Multica issue 编号（如 RIVER-170）。设置后作为 PR 标题前缀，
#                     Multica 据此把 PR 自动挂到该 issue；不设或格式无效则标题不变
#
# 成功 exit 0；失败 exit 1 —— 调用方应降级并告警。
set -euo pipefail

MD="${1:?用法: publish-digest.sh <digest.md>}"
SCRIPT_REPO="$(cd "$(dirname "$0")/.." && pwd)"
REPO="${DIGEST_REPO_DIR:-$SCRIPT_REPO}"
cd "$REPO"

[ -f "$MD" ] || { echo "错误：找不到 $MD" >&2; exit 1; }

PYTHON="$(command -v python3 || command -v python || true)"
[ -n "$PYTHON" ] || { echo "错误：找不到 python3 或 python" >&2; exit 1; }

# ---- PR 标题：带 issue 编号时加前缀，Multica 按标题里的编号自动挂 PR ----
# 编号会去空白、转大写；只接受 <PREFIX>-<number> 形式，其余值告警后忽略，不阻断发布。
ISSUE_KEY="$(printf '%s' "${ISSUE_KEY:-}" | tr -d '[:space:]' | tr '[:lower:]' '[:upper:]')"
if [ -n "$ISSUE_KEY" ]; then
  if printf '%s' "$ISSUE_KEY" | grep -Eq '^[A-Z][A-Z0-9_]*-[0-9]+$'; then
    PR_TITLE="$ISSUE_KEY news: digest"
  else
    echo "警告：ISSUE_KEY 格式无效（期望 RIVER-170 这类编号），PR 标题不加前缀" >&2
    ISSUE_KEY=""
  fi
fi
PR_TITLE="${PR_TITLE:-news: digest}"

# ---- 凭据：环境变量优先，其次 token 文件 ----
TOKEN="${GH_TOKEN:-}"
if [ -z "$TOKEN" ]; then
  TOKEN_FILE="${GH_TOKEN_FILE:-$REPO/.ai-news-github-token}"
  if [ -f "$TOKEN_FILE" ]; then
    TOKEN="$(tr -d '[:space:]' < "$TOKEN_FILE")"
  else
    echo "错误：需要环境变量 GH_TOKEN，或 $TOKEN_FILE" >&2
    exit 1
  fi
fi
export GH_TOKEN="$TOKEN"
export GIT_ASKPASS="$SCRIPT_REPO/scripts/git-askpass.sh"
export GIT_TERMINAL_PROMPT=0

WORK="$(mktemp -d)"
ORIGINAL_BRANCH="$(git rev-parse --abbrev-ref HEAD)"
JSON=""
cleanup() {
  rm -rf "$WORK"
  if [ -n "$JSON" ] && ! git ls-files --error-unmatch "$JSON" >/dev/null 2>&1; then
    rm -f "$JSON"
  fi
  git checkout -q "$ORIGINAL_BRANCH" 2>/dev/null || true
}
trap cleanup EXIT

echo "→ 同步 origin/main"
git fetch -q origin main

# ---- 先转到临时目录，避免污染当前工作区 ----
DAY="$("$PYTHON" scripts/md2digest.py "$MD" "$WORK" --print-date)"
[ -n "$DAY" ] || { echo "错误：无法从 $MD 识别期数日期" >&2; exit 1; }
JSON="content/digest/$DAY.json"
echo "→ 期数 $DAY"

if git cat-file -e "origin/main:$JSON" 2>/dev/null; then
  if [ "${FORCE_REPUBLISH:-0}" != "1" ]; then
    echo "错误：$DAY 已刊发。若确需重刊，设 FORCE_REPUBLISH=1。" >&2
    exit 1
  fi
  echo "警告：FORCE_REPUBLISH=1，将覆盖已刊发的 $DAY" >&2
fi

# ---- 切到发布分支后落盘，保证工作区与主线一致 ----
git checkout -q -B "digest/$DAY" origin/main
mkdir -p content/digest
cp "$WORK/content/digest/$DAY.json" "$JSON"

# 探测 node 是否真的能执行：snap 版在受限运行时里 command -v 成功但启动失败
# （snap-confine 缺 capability），必须按"不可用"处理，交给 CI 校验。
if node -e '' >/dev/null 2>&1; then
  echo "→ 本地校验"
  if ! node scripts/validate-digests.mjs; then
    echo "错误：校验未通过，未提交" >&2
    exit 1
  fi
else
  echo "→ node 不可用（未安装或无法执行），跳过本地校验（CI 仍会强制校验）" >&2
fi

git add "$JSON"
if git diff --cached --quiet -- "$JSON"; then
  echo "内容与 origin/main 一致，无需提交"
  exit 0
fi

git -c user.name="ai-news-agent" \
    -c user.email="143700831+HeShen-1@users.noreply.github.com" \
    commit -q -m "news: digest $DAY"

git push -q -u origin "digest/$DAY"
echo "→ 已推送分支 digest/$DAY"

# ---- 开 PR；CI 通过后由 digest-auto-merge 工作流合并 ----
if command -v gh >/dev/null 2>&1; then
  gh pr create --base main --head "digest/$DAY" \
    --title "$PR_TITLE $DAY" \
    --body "自动生成：$DAY 期。CI 校验 schema 与 topics，通过后自动合并。" \
    || echo "提示：PR 可能已存在" >&2
else
  SLUG="$(git remote get-url origin | sed -E 's#.*github\.com[:/]([^/]+/[^/]+?)(\.git)?$#\1#')"
  echo "→ 未安装 gh，请在浏览器打开："
  echo "   https://github.com/$SLUG/compare/main...digest/$DAY"
fi

echo "完成：$DAY 已提交为 PR，等待 CI 自动合并"
