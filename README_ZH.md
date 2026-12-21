<div align="center">

# The Tech Ledger

**All the tech that's fit to print.**

以数字报纸版面呈现的每日 AI 与科技情报台：精选 AI 行业日报、零 Key 开源与论文信号榜、全球 AI 科技市场行情、2022–2026 模型发布年表，以及刊发触发的日报存档与综述。

[![Live](https://img.shields.io/badge/live-news.riverkits.com-111111?style=flat-square&logo=cloudflare&logoColor=white)](https://news.riverkits.com)
[![CI](https://img.shields.io/github/actions/workflow/status/HeShen-1/The-Tech-Ledger/ci.yml?label=ci&style=flat-square&logo=githubactions&logoColor=white)](https://github.com/HeShen-1/The-Tech-Ledger/actions)
[![Next.js](https://img.shields.io/badge/Next.js-16-111111?style=flat-square&logo=next.js)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020?style=flat-square&logo=cloudflareworkers&logoColor=white)](https://workers.cloudflare.com)
[![License](https://img.shields.io/badge/license-Apache--2.0-CC0000?style=flat-square)](LICENSE)

[线上访问](https://news.riverkits.com) · [行业日报](https://news.riverkits.com/news) · [Signals & 行情](https://news.riverkits.com/signals) · [模型发布年表](https://news.riverkits.com/releases) · [每日报告](https://news.riverkits.com/reports) · [English](README.md)

</div>

---

## 页面预览

| 头版与全球行情跑马灯 | 全球 AI 与科技市场 (`/signals#markets`) |
|:---:|:---:|
| ![头版预览](public/screenshots/front-page.webp) | ![全球行情预览](public/screenshots/markets.webp) |

| 模型发布年表（2022–2026） | 报告日历与双语实时播报 (`/reports`) |
|:---:|:---:|
| ![模型发布年表](public/screenshots/releases.webp) | ![每日报告预览](public/screenshots/reports.webp) |

## 核心功能

- **数字报纸头版（`/`、`/en`）**：当日 AI 行业日报头条与摘要、整数像素清晰滚动行情条、The Wire 精选信号、全球 Markets 概览与版面索引。
- **AI 行业日报归档（`/news`、`/digest/[date]/[n]`）**：按日期、来源、关键词检索全部已刊发期数；提供 [`/feed/digest.xml`](https://news.riverkits.com/feed/digest.xml) RSS 订阅与 `⌘K` 构建期全站检索。
- **The Wire 实时信号（`/signals`）**：并行抓取 **GitHub Trending**（6h 半衰期）、**arXiv**（168h 半衰期）、**Hugging Face**（24h 半衰期）三个零 Key 公开来源，自动去重、按源归一化与时效衰减排序。
- **全球科技市场（`/signals#markets`、`/api/markets`）**：通过腾讯财经公开接口追踪 **7 个中/港/美科技与基准指数**（上证、深成、创业板、科创50、恒生科技、纳斯达克100、费城半导体ETF）与 **12 只全球 AI 核心科技股**（英伟达、微软、谷歌、Meta、AMD、台积电、博通、苹果、腾讯、阿里、小米、中芯国际），并结合同花顺 A 股 AI 产业链热度榜；按交易时段动态缓存（盘中 3 分钟 / 休市 30 分钟）并支持客户端共享轮询。
- **模型发布年表（`/releases`、`/en/releases`）**：人工校订收录 2022 年末至 2026 年 12 月共 **188 条**全球与中国 25 家实验室的模型发布（每条附官方公告链接），配有官方多色 SVG 实验室图标滚动轨道、边缘渐隐显色与吸顶年份切换栏。
- **每日报告与双语实时播报（`/reports`、`/reports/[date]`）**：日报刊发触发快照，支持日报内 `## 今日总结` 编辑社论、周报/月报汇总、UTC 日历归档以及跟随中英文切换的实时信号播报。
- **全站路由骨架屏**：中英文全部 18 个路由段内置报纸风格加载骨架屏。

## 技术栈

| 层级 | 选型 |
|---|---|
| 框架 | Next.js 16（App Router、RSC、Turbopack） |
| 前端 | React 19 · TypeScript 5（strict）· Tailwind CSS 3.4 · Framer Motion 11 · Lucide |
| 部署与边缘运行时 | Cloudflare Workers（`@opennextjs/cloudflare`） |
| 缓存与存档 | Cloudflare Workers KV（`LEDGER_KV`），本地开发自动降级为内存缓存 |
| 信号源 | GitHub Trending（HTML）· arXiv API（Atom）· Hugging Face API（JSON） |
| 行情源 | 腾讯财经（`qt.gtimg.cn`）· 同花顺热度榜（`dq.10jqka.com.cn`） |

## 本地运行

**前置要求**：Node.js 20+（CI 使用 Node 22）与 npm。

```bash
git clone https://github.com/HeShen-1/The-Tech-Ledger.git
cd The-Tech-Ledger
npm install
cp .env.example .env.local
npm run dev
```

打开 [http://localhost:3000](http://localhost:3000) 即可预览，无需配置任何第三方 API Key。

### 可选环境变量（生产部署与私有内容库拆分）

| 变量 | 用途 |
|---|---|
| `CRON_SECRET` | `POST /api/reports/snapshot` 鉴权 Bearer Token |
| `REFRESH_TOKEN` | 手动刷新 Wire 的请求头令牌（`x-refresh-token`） |
| `DIGEST_CONTENT_REPO` | 可选：私有日报内容仓库（如 `owner/repo`），构建时自动拉取 `content/digest/*.json` |
| `DIGEST_CONTENT_TOKEN` | 读取私有内容仓库的只读 GitHub PAT（`Contents: Read`） |
| `DIGEST_CONTENT_REF` | 私有内容仓库分支或标签（默认 `main`） |
| `DEEPSEEK_API_KEY` | 可选：用于周报/月报自动综述 |

#### 代码骨架与每日日报分离说明

如果希望公开仓库只保留项目骨架和示例日报，同时在私有仓库持续更新每日行业日报：

1. 在私有仓库维护 `content/digest/YYYY-MM-DD.json` 和 `content/topics.json`；
2. 在 Cloudflare Workers Builds 环境变量中配置 `DIGEST_CONTENT_REPO` 与 `DIGEST_CONTENT_TOKEN`；
3. `prebuild` 阶段的 `scripts/generate-content-bundles.mjs` 会自动拉取私有仓库全量日报打包；未配置该变量时（如开源用户本地开发或 Fork），自动使用公开仓库 `content/digest/` 内保留的 2 期示例日报。

## 常用命令

```bash
npm run dev                # 本地开发服务器 (:3000)
npm run build              # 生成内容包并执行生产构建
npm run cf:build           # 构建 Cloudflare Workers 产物
npm test                   # 运行全部单元测试（解析器、行情、缓存、年表、报告、搜索、双语）
npm run validate:digest    # 校验日报 JSON 结构与主题词表
npm run validate:releases  # 校验模型发布年表数据集
npm run lint               # ESLint 检查
npx tsc --noEmit           # TypeScript 类型检查
```

## 设计规范

报纸社论风格（样式令牌见 `app/globals.css` 与 `tailwind.config.ts`）：

- 全局零圆角（`0px`），仅浅色纸面（`#F9F9F7` 纸底、`#111111` 墨色、`#E5E5E0` 分割线、`#CC0000` 克制点缀红）
- 交互卡片采用 `4px 4px 0 #111111` 硬偏移阴影
- 字体：Playfair Display + Noto Serif SC（标题）、Lora + Noto Sans SC（正文）、Inter（界面）、JetBrains Mono `tabular-nums`（数据与标签）

## 开源协议

[Apache License 2.0](LICENSE) © 2026 HeShen
