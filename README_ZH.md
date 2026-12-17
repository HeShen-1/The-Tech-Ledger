<div align="center">

# The Tech Ledger 科技账本

**所有值得印刷的科技新闻。**

一份面向软件工程与 AI 研究的数字大报 —— 它盯着 GitHub Trending、arXiv 和 Hugging Face，给真正在动的东西排序，并亲手写出社论。

[![在线地址](https://img.shields.io/badge/live-the--tech--ledger.vercel.app-black?style=flat-square&logo=vercel&logoColor=white)](https://the-tech-ledger.vercel.app)
[![CI](https://img.shields.io/github/actions/workflow/status/HeShen-1/The-Tech-Ledger/ci.yml?label=ci&style=flat-square&logo=githubactions&logoColor=white)](https://github.com/HeShen-1/The-Tech-Ledger/actions)
[![Next.js](https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=next.js)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![License](https://img.shields.io/badge/license-Apache--2.0-D2211D?style=flat-square)](LICENSE)

[在线地址](https://the-tech-ledger.vercel.app) · [日报](https://the-tech-ledger.vercel.app/news) · [报告](https://the-tech-ledger.vercel.app/reports) · [关于](https://the-tech-ledger.vercel.app/about) · [English](README.md)

</div>

---

## 为什么做这个

大多数「热点」信息流只是一堵链接墙。这个项目只回答一个更窄的问题：**过去 24 小时里，发生了什么值得一线工程师知道的变化？**

信号按来源各自的半衰期衰减，所以 6 小时前的 GitHub 爆发会排在一周前的 arXiv 论文前面；跨源重复项会合并成一条；当天结果再由 LLM 主编写成散文 —— 导语、分源分析、展望。此外还有一份全自动的 AI 行业日报，每天上午 10:00 刊发。

## 目录

- [截图](#截图)
- [功能](#功能)
- [技术栈](#技术栈)
- [架构](#架构)
- [快速开始](#快速开始)
- [命令](#命令)
- [项目结构](#项目结构)
- [设计系统](#设计系统)
- [部署](#部署)
- [参与贡献](#参与贡献)
- [许可证](#许可证)

## 截图

| 热点版 | 报告档案 | 关于 |
|:---:|:---:|:---:|
| ![热点](public/screenshot-hero.png) | ![报告](public/screenshot-reports.png) | ![关于](public/screenshot-about.png) |

## 功能

**热点版**

- 排序流汇集三个公开来源，分别为 GitHub Trending、arXiv 和 Hugging Face
- 三个来源的半衰期分别为 6、168、24 小时
- 跨源去重：URL 归一化 + 标题 Levenshtein 相似度
- 来源筛选与金银铜排序，配实时跑马灯与来源健康面板

**社论**

- DeepSeek 生成报纸风格社论 —— 散文体，不是要点罗列
- 日报、周报、月报；周报与月报由下层摘要再合成
- 每日快照的日历档案
- 重新生成有节流：前三条信号变化 **且** 间隔超过 6 小时

**每日 AI 日报**

- 每期日报对应一个 JSON 文件
- 每条都有独立阅读页（`/digest/[date]/[n]`），附原始来源
- RSS：[`/feed/digest.xml`](https://the-tech-ledger.vercel.app/feed/digest.xml)
- 发布脚本将 Markdown 转成 JSON，创建 PR 供校验和合并

**工程卫生**

- 信号和市场数据的 KV 缓存在下一个 UTC 整点过期。同一数据流的并发请求在缓存未命中时共用一次抓取。
- 缓存过期兜底 —— 单个来源挂掉只会降级页面，不会把页面打崩
- 向 `main` 推送或提交以它为目标的 PR 时，CI 将 `npm run check` 中的各步骤、日报校验和 Gitleaks 扫描作为阻断检查。`npm audit` 仅作提示。

## 技术栈

| 层 | 选择 |
|---|---|
| 框架 | Next.js 16 App Router、React 19、Node.js 22.x（最低 22.18.0） |
| 语言 | TypeScript 5，strict |
| 样式 | Tailwind CSS 3.4 + 自定义 CSS 变量 |
| 动效 | Framer Motion 11 |
| 缓存 | Upstash Redis（`@vercel/kv` 客户端） |
| 信号来源 | GitHub Trending、arXiv、Hugging Face（无需密钥） |
| 站内搜索 | 构建时生成 `/search-index.json` |
| 社论 | [DeepSeek](https://api-docs.deepseek.com)（`deepseek-flash`） |
| 图标 | [Lucide](https://lucide.dev) |
| 托管 | Vercel |

## 架构

```
浏览器
  └─ Next.js 16 App Router
       ├─ getTrending()  →  KV 命中？ ── 是 ─→ 渲染
       │                     │ 否
       │                     └→ Promise.all(GitHub Trending, arXiv, Hugging Face)
       │                          → 去重 → 时效衰减排序 → 写 KV
       ├─ lib/digest.ts  →  content/digest/*.json  →  /news、/digest/…、RSS
       └─ lib/reports.ts →  KV 快照 + DeepSeek  →  /reports、周报、月报
```

中英首页和 Signals 页均使用每小时重新验证的 ISR（3600 秒）。新闻页按请求渲染，语言切换链接带当前筛选条件。发布页保持静态生成，水合后链接才带上 `?lab=`。运行在 Node.js 上的 `proxy.ts` 会拦截非法报告日期，仅在已保存的语言偏好与当前镜像页不一致时才重定向。

日报刊发触发快照。`digest-auto-merge.yml` 在合并日报 PR 后调用 `POST /api/reports/snapshot`。`report-on-publish.yml` 处理 `main` 上的日报推送及手动补跑。没有定时任务。

## 快速开始

使用 npm 和 **Node.js 22.x（最低 22.18.0）**，与 CI 保持一致。测试通过 Node.js 内置的类型剥离功能直接运行 TypeScript。`engines.node` 还会覆盖 Vercel 项目设置，将构建和运行环境限定在 Node.js 22.x。

[Next.js 已支持 ESLint 10](https://nextjs.org/docs/app/guides/upgrading/version-16#next-lint-command)。`eslint-config-next` 引入的三个插件仍只声明兼容到 ESLint 9。npm 的 `overrides` 仅适用于该配置下列出的插件版本。各插件声明支持 ESLint 10 后，可逐项移除对应配置并运行 `npm ci --strict-peer-deps` 和 `npm run lint` 验证。

```bash
git clone https://github.com/HeShen-1/The-Tech-Ledger.git
cd The-Tech-Ledger
npm ci
cp .env.example .env.local
npm run dev
```

打开 [http://localhost:3000](http://localhost:3000)。

本地构建和渲染无需密钥。网络受限时，部分公开来源可能不可用。[可选的 Node.js 代理配置](docs/RUNBOOK.md#2-local-proxy-development-only)要求在 22.x 系列中使用 22.21.0 或更高版本。按需配置以下服务。

| 变量 | 必需 | 用途 |
|---|:---:|---|
| `DEEPSEEK_API_KEY` | 生成社论时 | 社论生成 |
| `REFRESH_TOKEN` | 手动刷新时 | 保护热点手动刷新 |
| `CRON_SECRET` | 生成报告时 | 刊发触发的快照接口 Bearer token |
| `KV_REST_API_URL` / `KV_REST_API_TOKEN` | 使用 KV 时 | 小时级数据缓存和报告存储 |

## 命令

| 命令 | 作用 |
|---|---|
| `npm run dev` | 开发服务器，:3000 |
| `npm run build` | 生产构建，为每条已刊发的日报条目生成静态详情页 |
| `npm start` | 启动生产构建 |
| `npm run lint` | ESLint 10 CLI，使用 Next.js Core Web Vitals 规则 |
| `npx tsc --noEmit` | 类型检查 |
| `npm test` | 独立运行 Node.js 测试，无需构建 |
| `npm run test:production` | 在 `npm run build` 后检查构建产物及本地生产服务的 HTTP 响应 |
| `npm run check` | 类型检查 → 代码检查 → 单元测试 → 生产构建 → 生产回归测试 |
| `npm run validate:digest` / `npm run validate:releases` | 分别校验日报和模型发布数据 |

日报发布（维护者用）：

```bash
bash scripts/publish-digest.sh path/to/digest.md
```

## 项目结构

```
app/                  App Router 页面及路由处理器，含中文和 /en 英文版
proxy.ts              报告参数校验和语言重定向（Node.js）
eslint.config.mjs     ESLint 扁平配置
tests/                单元测试和构建后的生产检查
components/           导航、报头、跑马灯、信号卡、日历、社论展示
lib/
  aggregator.ts       抓取 → 去重 → 排序 → 缓存
  sources.ts          GitHub Trending、arXiv 和 Hugging Face 客户端
  dedup.ts            URL 归一化 + 标题相似度
  ai-summary.ts       DeepSeek 社论生成
  reports.ts          快照采集 + 周报/月报合成
  digest.ts           日报 JSON 读取
  cache.ts            KV 封装（全部带守卫）
content/digest/       已刊发日报，每天一个 JSON
scripts/              日报发布流水线
docs/                 PRD、架构、agent 文档
.agents/skills/       项目级 agent 技能
```

## 设计系统

这是刻意设定的约束，不是主题：**Newsprint**（新闻印刷）。

- **零圆角**，所有元素，无例外
- **无软阴影** —— 悬停用硬偏移 `4px 4px 0 #111111`
- **只有浅色。** 无暗色模式、无渐变、无模糊
- **边框即结构。** 可见网格线承担布局
- **红色（`#CC0000`）占比低于 1%** —— 徽标、悬停下划线、主按钮
- **字体：** Playfair Display（标题）、Lora（正文）、Inter（UI）、JetBrains Mono（数据）
- **动效：** 快而机械，只动 `transform`/`opacity`，尊重 `prefers-reduced-motion`

设计变量在 `app/globals.css` 与 `tailwind.config.ts`。

## 部署

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/HeShen-1/The-Tech-Ledger)

1. 把仓库导入 Vercel —— 会自动识别 Next.js 预设。
2. 从 [Vercel Marketplace](https://vercel.com/docs/redis) 接入 Upstash Redis。检查项目环境变量，确保 REST 地址和令牌分别映射到 `@vercel/kv` 客户端读取的 `KV_REST_API_URL` 和 `KV_REST_API_TOKEN`。
3. 为社论、手动刷新和快照分别配置 `DEEPSEEK_API_KEY`、`REFRESH_TOKEN` 和 `CRON_SECRET`。
4. 在仓库 Secrets 中设置相同的 `CRON_SECRET`，需要时在仓库 Variables 中设置 `SITE_URL`。

每次推送到 `main` 都会构建并部署；digest 合并还会触发供 `/reports` 使用的快照。

## 参与贡献

- Issue 记在 [GitHub Issues](https://github.com/HeShen-1/The-Tech-Ledger/issues)（`gh issue create`）。
- 先读 [`AGENTS.md`](AGENTS.md) —— 里面记着设计铁律、缓存不变量和两条容易被破坏的数据管道。
- 开 PR 前运行 `npm run check`。
- `content/digest/**` 是只追加的生产数据，不要改写已刊发的期数。

## 许可证

[Apache License 2.0](LICENSE) © 2026 HeShen

## 致谢

早期版本使用了 [Firecrawl](https://firecrawl.dev)、[Tavily](https://tavily.com)、[Exa](https://exa.ai)。也感谢 [DeepSeek](https://www.deepseek.com) 和 [Vercel](https://vercel.com)。
