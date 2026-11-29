#!/usr/bin/env bash
# GIT_ASKPASS 助手：凭据只从环境变量或文件读取，
# token 不进入 remote URL / 进程参数 / git config。
TOKEN="${GH_TOKEN:-}"
if [ -z "$TOKEN" ]; then
  TOKEN_FILE="${GH_TOKEN_FILE:-$(cd "$(dirname "$0")/.." && pwd)/.ai-news-github-token}"
  if [ -f "$TOKEN_FILE" ]; then
    TOKEN="$(tr -d '[:space:]' < "$TOKEN_FILE")"
  fi
fi

case "$1" in
  *sername*)
    echo "HeShen-1"
    ;;
  *)
    printf '%s\n' "$TOKEN"
    ;;
esac
