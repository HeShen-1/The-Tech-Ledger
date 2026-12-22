import type { Locale, MirroredBase } from "./i18n.ts";
import type { ReleaseType } from "./releases/schema.ts";

/**
 * Page copy for the mirrored pages that carry localised prose (front page and
 * the news archive). Reports, About and API are English-only prose on both
 * editions by design — see AGENTS.md, "Bilingual chrome". Their chrome is
 * localised and their metadata still has to say the right thing on each
 * edition, so a `MetaCopy` per page lives here even though the body copy does
 * not.
 */

/** Localized `<title>` and description for a mirrored page. */
export interface MetaCopy {
  title: string;
  description: string;
}

export interface InsideIndexCopy {
  heading: string;
  count: (sections: number) => string;
  sections: ReadonlyArray<{
    index: string;
    label: string;
    detail: string;
    base: MirroredBase;
  }>;
}

export interface FrontPageCopy {
  emptyEyebrow: string;
  emptyTitle: string;
  emptyBody: string;
  emptyCta: string;
  notPublishedBadge: string;
  fallbackNotice: (date: string) => string;
  leadHeading: string;
  itemOf: (itemNo: string, total: number, date: string) => string;
  filed: string;
  readItem: string;
  todaysIssue: string;
  allStories: (count: number) => string;
  secondaryFooter: (sourceName: string) => string;
}

export interface NewsCopy {
  metaDescription: string;
  eyebrow: string;
  title: string;
  cadence: string;
  issueSummary: (issues: number, items: number) => string;
  latest: (date: string) => string;
  rss: string;
  /** Empty for Chinese; the English archive says why item pages stay Chinese. */
  itemLanguageNote: string;
  emptyArchive: string;
  notPublishedBadge: string;
  fallbackNotice: (date: string) => string;
  missing: {
    eyebrow: string;
    titleNoIssue: (date: string) => string;
    titleInvalidDate: string;
    bodyNoIssue: string;
    bodyInvalidDate: string;
    backToday: string;
    openLatest: (date: string) => string;
    searchAll: (query: string) => string;
  };
  controls: {
    aria: string;
    eyebrow: string;
    issuesOnFile: (issues: number) => string;
    searchView: string;
    dateLabel: string;
    sourceLabel: string;
    keywordLabel: string;
    previousAria: string;
    nextAria: string;
    allDates: string;
    missingDateOption: (date: string) => string;
    itemCountSuffix: (count: number) => string;
    allSources: string;
    placeholder: string;
    clearAria: string;
    scopeDate: (date: string) => string;
    scopeAll: string;
    backToday: string;
  };
  issueList: {
    issueLabel: (issueNo: number) => string;
    archiveIssue: string;
    itemCount: (count: number) => string;
    filteredCount: (count: number) => string;
    fullIssue: string;
    filteredOutEyebrow: string;
    filteredOutTitle: (source: string) => string;
    filteredOutBody: (total: number, sources: number) => string;
    viewAllItems: string;
    originalDate: (date: string) => string;
  };
  results: {
    noMatchesEyebrow: string;
    noMatchesTitle: (query: string) => string;
    noMatchesBody: string;
    noMatchesFiltered: string;
    noMatchesRetry: string;
    clearKeyword: string;
    clearSource: string;
    clearDate: string;
    heading: (query: string) => string;
    summary: (matches: number, shown: number, issues: number) => string;
    label: string;
    within: (date: string) => string;
    source: (source: string) => string;
    truncation: (shown: number) => string;
    groupSummary: (matches: number) => string;
  };
}

export interface WireCopy {
  heading: string;
  note: (shown: number, total: number) => string;
  staleBadge: string;
  stale: string;
  viewAll: string;
  empty: string;
  filteredEmpty: (label: string) => string;
  tabs: Record<"all" | "github" | "arxiv" | "huggingface", string>;
}

export interface MarketsCopy {
  heading: string;
  indicesHeading: string;
  techStocksHeading: string;
  hotHeading: string;
  viewAll: string;
  empty: string;
  tickerLabel: string;
  conceptsLabel: string;
  updatedPrefix: string;
  sessionOpen: string;
  sessionClosed: string;
  regions: { cn: string; hk: string; us: string };
}

export interface ReleasesTimelineCopy {
  filterLabel: string;
  filterAria: string;
  allLabs: string;
  clearFilter: string;
  jumpLabel: string;
  allYears: string;
  entriesSingular: string;
  entriesPlural: string;
  filteredBy: string;
  noMatch: string;
  openWeights: string;
  closedWeights: string;
  parametersLabel: string;
  officialLabel: string;
  typeLabels: Record<ReleaseType, string>;
}

export interface ReleasesCopy {
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  title: string;
  intro: string;
  stats: (releases: number, labs: number, from: string, to: string) => string;
  openWeightsStat: (open: number, total: number) => string;
  emptyArchive: string;
  backHome: string;
  timeline: ReleasesTimelineCopy;
}

export interface SignalsTabsCopy {
  tabs: { all: string; github: string; arxiv: string; huggingface: string; markets: string };
  groups: { github: string; arxiv: string; huggingface: string };
  allHeading: string;
  signalCountLabel: string;
  marketCountLabel: string;
  techStockCountLabel: string;
  emptyAll: string;
  emptySource: string;
  marketsUnavailable: string;
  marketsHeading: string;
  techStocksHeading: string;
  techColumns: {
    name: string;
    region: string;
    price: string;
    change: string;
    changePercent: string;
    quote: string;
  };
  marketColumns: {
    rank: string;
    name: string;
    change: string;
    heat: string;
    concepts: string;
    quote: string;
  };
  quoteLabel: string;
}

export interface SignalsCopy extends SignalsTabsCopy {
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  title: string;
  intro: string;
  updated: (wire: string, markets: string) => string;
  stale: string;
  healthHeading: string;
  feedHeading: string;
  feedHealthy: string;
  feedUnhealthy: string;
  statusLabels: { ok: string; error: string; timeout: string; skipped: string; unknown: string };
  marketsHeading: string;
  backHome: string;
}

export interface ReportsCopy {
  eyebrow: string;
  title: string;
  intro: string;
  todayTitle: string;
  notYetGenerated: string;
  weeklyTitle: string;
  weeklyPending: string;
  monthlyTitle: string;
  monthlyPending: string;
  noSnapshotsNotice: string;
  todayLiveHeading: (date: string) => string;
  calendarPrevAria: string;
  calendarNextAria: string;
}

export interface SystemCopy {
  skipToContent: string;
  errorEyebrow: string;
  errorTitle: string;
  errorBody: string;
  errorRetry: string;
  notFoundEyebrow: string;
  notFoundTitle: string;
  notFoundBody: string;
  notFoundBackHome: string;
  topicLabels: Record<string, string>;
}

export interface AboutCopy {
  mastheadEyebrow: string;
  title: string;
  tagline: string;
  established: string;
  brandEyebrow: string;
  brandHeadlineLine1: string;
  brandHeadlineLine2: string;
  brandItalicSecondLine: boolean;
  brandLead: string;
  ctaToday: string;
  ctaArchive: string;
  ctaReports: string;
  briefHeading: string;
  briefRows: ReadonlyArray<readonly [string, string]>;
  missionEyebrow: string;
  missionDropCap?: string;
  missionLead: string;
  missionParagraph2Prefix: string;
  missionParagraph2Strong: string;
  missionParagraph2Suffix: string;
  missionParagraph3: string;
  howEyebrow: string;
  howIntro: string;
  howStepPrefix: string;
  howSteps: ReadonlyArray<{ step: string; title: string; desc: string }>;
  howDivider: string;
  howFootnote: string;
  stackEyebrow: string;
  stackItems: ReadonlyArray<{ name: string; role: string; url: string }>;
  editionEyebrow: string;
  editionVol: string;
  editionVolRest: string;
  editionPublisherLabel: string;
  editionPublisherValue: string;
  editionEditorLabel: string;
  editionEditorValue: string;
  editionSourcePrefix: string;
  editionSourceLinkLabel: string;
  editionSourceSuffix: string;
  editionDesignNote: string;
  backCta: string;
}

export interface PageCopy {
  insideIndex: InsideIndexCopy;
  frontPage: FrontPageCopy;
  wire: WireCopy;
  markets: MarketsCopy;
  news: NewsCopy;
  releases: ReleasesCopy;
  signals: SignalsCopy;
  reports: ReportsCopy;
  about: AboutCopy;
  system: SystemCopy;
  reportsMeta: MetaCopy;
  aboutMeta: MetaCopy;
  apiMeta: MetaCopy;
}

const zh: PageCopy = {
  insideIndex: {
    heading: "Inside Index",
    count: (sections) => `${sections} sections`,
    sections: [
      {
        index: "01",
        label: "News",
        base: "/news",
        detail: "今天的 AI 行业日报，以及全部已刊发的期数。每条都附原始来源。",
      },
      {
        index: "02",
        label: "Signals",
        base: "/signals",
        detail: "完整的 Wire：GitHub Trending、arXiv 与 Hugging Face 的全部信号，外加 AI 产业链行情表。",
      },
      {
        index: "03",
        label: "Releases",
        base: "/releases",
        detail: "全球与中国实验室的模型发布年表，从 2022 年 11 月至今，每条都附官方公告。",
      },
      {
        index: "04",
        label: "Reports",
        base: "/reports",
        detail: "按天存下的采样快照，以及每周、每月的综述版。",
      },
      {
        index: "05",
        label: "About",
        base: "/about",
        detail: "这份报纸是什么、每天如何编辑，以及它由什么搭起来。",
      },
    ],
  },
  frontPage: {
    emptyEyebrow: "The Presses Are Cold",
    emptyTitle: "No issue has been published yet.",
    emptyBody: "头版将在第一期日报刊发后展示。",
    emptyCta: "Visit the archive",
    notPublishedBadge: "今日未刊发",
    fallbackNotice: (date) => `今日尚未刊发，显示最近一期 ${date} 的头版`,
    leadHeading: "Lead Story",
    itemOf: (itemNo, total, date) => `第 ${itemNo} / ${total} 条 · ${date}`,
    filed: "Filed",
    readItem: "阅读全文",
    todaysIssue: "本期摘要",
    allStories: (count) => `查看全部 ${count} 条 →`,
    secondaryFooter: (sourceName) => `${sourceName} · 阅读条目 →`,
  },
  wire: {
    heading: "The Wire",
    note: (shown, total) => `${shown} / ${total} 条信号`,
    staleBadge: "缓存兜底",
    stale: "上游刚刚失联，显示最近一次成功的信号。",
    viewAll: "查看完整 Signals →",
    empty: "三个来源这次都没有返回内容。The Wire is quiet.",
    filteredEmpty: (label) => `${label} 这一轮没有返回可用信号。`,
    tabs: {
      all: "全部",
      github: "GitHub",
      arxiv: "arXiv",
      huggingface: "Hugging Face",
    },
  },
  markets: {
    heading: "Markets",
    indicesHeading: "全球科技与基准指数",
    techStocksHeading: "全球 AI 核心科技股",
    hotHeading: "A 股 AI 产业链热门",
    viewAll: "完整行情表 →",
    empty: "行情数据暂不可用。",
    tickerLabel: "Markets",
    conceptsLabel: "概念",
    updatedPrefix: "更新于",
    sessionOpen: "交易中",
    sessionClosed: "已休市",
    regions: { cn: "A股", hk: "港股", us: "美股" },
  },
  releases: {
    metaTitle: "模型发布年表 — The Tech Ledger",
    metaDescription:
      "自 ChatGPT 时代起全球与中国实验室的模型发布年表，每一条都附官方公告链接。",
    eyebrow: "The Archive",
    title: "Releases",
    intro:
      "2022 年末以来每一次重要的模型发布，按发布时间排列。全球与中国实验室兼收，全部人工校订，每条都指向官方公告。",
    stats: (releases, labs, from, to) =>
      `共 ${releases} 条发布 · ${labs} 家实验室 · ${from} 至 ${to}`,
    openWeightsStat: (open) => `其中 ${open} 条开放权重`,
    emptyArchive: "档案尚未录入任何发布。",
    backHome: "← 回到头版",
    timeline: {
      filterLabel: "按实验室筛选",
      filterAria: "按实验室筛选发布年表",
      allLabs: "全部实验室",
      clearFilter: "清除筛选",
      jumpLabel: "年份",
      allYears: "全部",
      entriesSingular: "条",
      entriesPlural: "条",
      filteredBy: "当前筛选",
      noMatch: "档案里暂时没有这家实验室的发布。",
      openWeights: "开放权重",
      closedWeights: "权重闭源",
      parametersLabel: "参数",
      officialLabel: "官方公告",
      typeLabels: {
        llm: "语言",
        reasoning: "推理",
        multimodal: "多模态",
        image: "图像",
        video: "视频",
        audio: "语音",
        code: "代码",
        embedding: "向量",
      },
    },
  },
  signals: {
    metaTitle: "Signals — The Tech Ledger",
    metaDescription:
      "完整的 Wire：GitHub Trending、arXiv 与 Hugging Face 的全部信号，以及 AI 产业链行情表。",
    eyebrow: "The Wire",
    title: "Signals",
    intro:
      "每小时从三个公开平台抓取的完整信号列表：代码、论文与模型。Markets 标签页汇总全球科技指数、AI 核心科技股与 A 股 AI 产业链热度榜（盘中每 3 分钟刷新，仅保留事实字段）。",
    updated: (wire, markets) => `Wire ${wire} · Markets ${markets}`,
    stale: "上游刚刚失联，本轮显示最近一次成功的 Wire。",
    healthHeading: "Source Health",
    feedHeading: "Market Feed",
    feedHealthy: "行情接口正常（盘中 3 分钟刷新）",
    feedUnhealthy: "行情接口暂不可用",
    statusLabels: {
      ok: "正常",
      error: "失败",
      timeout: "超时",
      skipped: "跳过",
      unknown: "未知",
    },
    tabs: {
      all: "全部",
      github: "GitHub",
      arxiv: "arXiv",
      huggingface: "Hugging Face",
      markets: "Markets",
    },
    groups: {
      github: "GitHub Trending",
      arxiv: "arXiv 最新论文",
      huggingface: "Hugging Face Trending",
    },
    allHeading: "全部信号",
    signalCountLabel: "条信号",
    marketCountLabel: "只个股",
    techStockCountLabel: "只科技股",
    emptyAll: "这一轮三个来源都没有返回信号。The Wire is quiet.",
    emptySource: "这一轮没有返回可用信号。",
    marketsUnavailable: "行情数据暂不可用，稍后自动重试。",
    techStocksHeading: "全球 AI 核心科技股",
    techColumns: {
      name: "名称",
      region: "市场",
      price: "最新价",
      change: "涨跌额",
      changePercent: "涨跌幅",
      quote: "行情",
    },
    marketColumns: {
      rank: "序号",
      name: "名称",
      change: "涨跌",
      heat: "热度",
      concepts: "概念",
      quote: "行情",
    },
    quoteLabel: "行情 →",
    marketsHeading: "全球 AI 与科技市场",
    backHome: "← 回到头版",
  },
  news: {
    metaDescription:
      "每日 AI 行业资讯日报：大模型、AI 芯片、Agent、应用落地、行业政策与投融资动态，每条附原始来源。",
    eyebrow: "The News",
    title: "AI 行业日报",
    cadence: "每日 10:00 刊发",
    issueSummary: (issues, items) => `${issues} 期 / ${items} 条`,
    latest: (date) => `最新一期 ${date}`,
    rss: "RSS 订阅 ↗",
    itemLanguageNote: "",
    emptyArchive: "尚未刊发任何日报。The presses are warming up.",
    notPublishedBadge: "今日未刊发",
    fallbackNotice: (date) => `今日尚未刊发，显示最近一期 ${date}`,
    missing: {
      eyebrow: "Not In The Archive",
      titleNoIssue: (date) => `${date} 没有刊发日报`,
      titleInvalidDate: "日期格式无效",
      bodyNoIssue:
        "存档里只有真正刊发过的期数，这一天没有 Digest Issue。选择其它日期，或回到今天这一期。",
      bodyInvalidDate:
        "日期需要是 YYYY-MM-DD 形式的真实日历日。从上方日期选择器里挑一期即可。",
      backToday: "回到今天",
      openLatest: (date) => `打开最近一期 ${date}`,
      searchAll: (query) => `在全部期数中检索「${query}」`,
    },
    controls: {
      aria: "期刊管理",
      eyebrow: "Archive Desk",
      issuesOnFile: (issues) => `共 ${issues} 期刊发`,
      searchView: " · 检索视图",
      dateLabel: "日期",
      sourceLabel: "来源",
      keywordLabel: "关键词",
      previousAria: "上一期（更早）",
      nextAria: "下一期（更新）",
      allDates: "全部日期",
      missingDateOption: (date) => `${date}（未刊发）`,
      itemCountSuffix: (count) => (count > 0 ? `（${count} 条）` : ""),
      allSources: "全部来源",
      placeholder: "标题、摘要或来源",
      clearAria: "清除关键词",
      scopeDate: (date) => `检索范围：${date}`,
      scopeAll: "检索全部已刊发期数",
      backToday: "回到今天",
    },
    issueList: {
      issueLabel: (issueNo) => `第 ${issueNo} 期`,
      archiveIssue: "存档期",
      itemCount: (count) => `共 ${count} 条`,
      filteredCount: (count) => `筛选后 ${count} 条`,
      fullIssue: "本期全目录",
      filteredOutEyebrow: "Filtered Out",
      filteredOutTitle: (source) => `本期没有来源「${source}」的条目。`,
      filteredOutBody: (total, sources) =>
        `这一期共刊发 ${total} 条，来自 ${sources} 个来源。清除来源筛选即可看到全部条目。`,
      viewAllItems: "查看本期全部条目",
      originalDate: (date) => `原文发布 ${date}`,
    },
    results: {
      noMatchesEyebrow: "No Matches",
      noMatchesTitle: (query) => `没有找到与「${query}」匹配的条目。`,
      noMatchesBody: "关键词会匹配标题、摘要与来源名。",
      noMatchesFiltered: "当前还叠着筛选条件，可以逐个清除后再试。",
      noMatchesRetry: "换一个词试试。",
      clearKeyword: "清除关键词",
      clearSource: "清除来源筛选",
      clearDate: "清除日期筛选",
      heading: (query) => `「${query}」`,
      summary: (matches, shown, issues) =>
        `命中 ${matches} 条 · 显示 ${shown} 条 · ${issues} 期`,
      label: "Search Results",
      within: (date) => `限定 ${date} ×`,
      source: (source) => `来源 ${source} ×`,
      truncation: (shown) =>
        `只渲染前 ${shown} 条命中；用更具体的关键词或来源筛选缩小范围。`,
      groupSummary: (matches) => `${matches} 条命中 · 打开这一期 →`,
    },
  },
  reports: {
    eyebrow: "Archive",
    title: "Reports",
    intro:
      "每日信号快照存档。点击日历中标记的日期可查看当天报告，周报与月报汇总当期核心动态。",
    todayTitle: "今日报告",
    notYetGenerated: "尚未生成",
    weeklyTitle: "每周综述",
    weeklyPending: "每周一生成上周综述",
    monthlyTitle: "每月综述",
    monthlyPending: "每月末生成当月综述",
    noSnapshotsNotice: "尚无已归档快照。报告随每日刊发生成，下方展示今日实时信号汇总。",
    todayLiveHeading: (date) => `今日实时报告 — ${date}`,
    calendarPrevAria: "上一个月",
    calendarNextAria: "下一个月",
  },
  about: {
    mastheadEyebrow: "报头说明",
    title: "关于 The Tech Ledger",
    tagline: "「只印值得留意的科技情报。」",
    established: "创刊于 2026 年 6 月 · 数字版",
    brandEyebrow: "办报定位",
    brandHeadlineLine1: "每日一版，",
    brandHeadlineLine2: "日日校订。",
    brandItalicSecondLine: false,
    brandLead:
      "The Tech Ledger 是一份面向 AI 与软件工程领域的每日数字报纸：头版汇集当日精选 AI 行业日报、实时开源与论文信号、全球 AI 科技市场行情与模型发布年表，并随每日刊发留存报告归档。每条内容都注明日期与原始来源，几分钟就能读完当天真正值得关注的变化。",
    ctaToday: "查看今日头版 →",
    ctaArchive: "浏览日报归档",
    ctaReports: "打开每日报告",
    briefHeading: "简明档案",
    briefRows: [
      ["刊期", "每日一版"],
      ["行业日报", "每日精选一期，附原始链接"],
      ["模型年表", "2022 年至今，官方公告校订"],
      ["市场行情", "中港美核心指数与 AI 科技股"],
      ["版本", "Vol. I · 数字版"],
    ],
    missionEyebrow: "办报初衷",
    missionLead:
      "技术圈每天都在加速。GitHub 上不断涌现新仓库，Hugging Face 榜单频繁更替，arXiv 论文持续刷屏。想跟上节奏，往往要在十几个标签页之间来回切换，却依然容易漏掉真正重要的进展。",
    missionParagraph2Prefix: "",
    missionParagraph2Strong: "The Tech Ledger",
    missionParagraph2Suffix:
      " 把这些分散的动态收拢到一张报纸版面上：一边是每日校订的 AI 行业日报与模型发布年表，另一边是每小时自动更新的开源项目、学术论文与全球科技市场行情，按主次层次排好版，打开就能读。",
    missionParagraph3:
      "这个站点本身也是一份完全开源的全栈工程实践——从上游抓取、边缘缓存到排版系统均托管在 GitHub，既是每天顺手翻阅的情报台，也是持续演进的代码样本。",
    howEyebrow: "运作方式",
    howIntro:
      "站点由实时信号与结构化归档两条管线驱动：实时信号每小时并行读取三个无需 API Key 的公开数据源，全球行情在开盘时段按 3 分钟窗口刷新，日报与模型年表则在构建期完成校验与打包。",
    howStepPrefix: "步骤",
    howSteps: [
      {
        step: "01",
        title: "采集",
        desc: "分别解析 GitHub Trending 页面、arXiv Atom 接口与 Hugging Face 模型榜，并接入腾讯财经与同花顺公开行情。",
      },
      {
        step: "02",
        title: "排序",
        desc: "按 URL 归一化与标题相似度去重，各来源先内部归一化，再结合半衰期时间衰减计算跨源综合分。",
      },
      {
        step: "03",
        title: "刊发",
        desc: "头版汇总当日日报、精选信号与市场概览；每日新日报合并后自动触发站点重建并留存当日报告快照。",
      },
    ],
    howDivider: "去重与边缘缓存",
    howFootnote:
      "实时信号按 UTC 整点窗口缓存在 Cloudflare Workers KV 中，行情在开盘时段缩短至 3 分钟、休市延长至 30 分钟；若上游短暂异常，页面会回退至最近一次健康快照，绝不将空结果写入缓存。",
    stackEyebrow: "技术栈",
    stackItems: [
      { name: "Next.js 16", role: "框架 — App Router、SSR 与静态生成", url: "https://nextjs.org" },
      { name: "Tailwind CSS", role: "样式 — 报纸设计令牌与网格系统", url: "https://tailwindcss.com" },
      { name: "Framer Motion", role: "动效 — 轻量进场与滚动联动", url: "https://framer.com/motion" },
      { name: "Cloudflare Workers", role: "运行时 — 基于 OpenNext 的边缘 SSR 与 API", url: "https://workers.cloudflare.com" },
      { name: "Cloudflare Workers KV", role: "缓存 — 信号整点窗口与行情时段缓存", url: "https://developers.cloudflare.com/kv/" },
      { name: "DeepSeek", role: "综述 — 周报与月报汇总生成", url: "https://www.deepseek.com" },
      { name: "公开数据源", role: "数据 — GitHub、arXiv、Hugging Face、腾讯财经、同花顺", url: "https://news.riverkits.com/api" },
      { name: "Lucide", role: "图标 — 克制、锐利的线性图标", url: "https://lucide.dev" },
    ],
    editionEyebrow: "版权与版本",
    editionVol: "Vol. I",
    editionVolRest: "数字版 · 创刊于 2026 年 6 月",
    editionPublisherLabel: "出版",
    editionPublisherValue: "The Tech Ledger Press",
    editionEditorLabel: "主编",
    editionEditorValue: "He Wenwan",
    editionSourcePrefix: "项目源码基于 Apache-2.0 协议开源，托管于 ",
    editionSourceLinkLabel: "GitHub (HeShen-1/The-Tech-Ledger)",
    editionSourceSuffix: "。",
    editionDesignNote:
      "界面遵循报纸版面规范：零圆角、硬朗边框与网格线，以及源自传统铅字报刊的字号层级。",
    backCta: "← 回到头版",
  },
  system: {
    skipToContent: "跳至正文内容",
    errorEyebrow: "错误",
    errorTitle: "页面渲染出错",
    errorBody: "加载内容时出现异常，请稍后重试。",
    errorRetry: "重新加载",
    notFoundEyebrow: "404",
    notFoundTitle: "页面不存在",
    notFoundBody: "你访问的页面可能已迁移或尚未刊发。",
    notFoundBackHome: "← 回到头版",
    topicLabels: {
      llm: "大模型",
      agents: "智能体",
      "open-source": "开源",
      chips: "AI芯片",
      infra: "算力设施",
      "embodied-ai": "具身智能",
      research: "学术研究",
      apps: "应用落地",
      policy: "政策监管",
      funding: "融资并购",
      security: "安全",
      business: "商业动态",
    },
  },
  reportsMeta: {
    title: "报告 — The Tech Ledger",
    description:
      "每天存下的信号快照，以及每周、每月的综述版；报告随当天的日报刊发后生成。",
  },
  aboutMeta: {
    title: "关于 — The Tech Ledger",
    description:
      "关于 The Tech Ledger —— 以数字报纸版面呈现的实时科技情报：The Wire、Markets 与模型发布年表。",
  },
  apiMeta: {
    title: "API — The Tech Ledger",
    description:
      "The Tech Ledger 的公开 JSON 接口：The Wire、Source 健康度、Markets 行情与报告快照。",
  },
};

function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

const en: PageCopy = {
  insideIndex: {
    heading: "Inside Index",
    count: (sections) => `${sections} sections`,
    sections: [
      {
        index: "01",
        label: "News",
        base: "/news",
        detail:
          "Today's AI digest issue, plus every issue published so far — each with its original source.",
      },
      {
        index: "02",
        label: "Signals",
        base: "/signals",
        detail:
          "The complete Wire — every GitHub Trending, arXiv and Hugging Face signal, plus the AI-chain markets table.",
      },
      {
        index: "03",
        label: "Releases",
        base: "/releases",
        detail:
          "A timeline of model releases from global and Chinese labs since late 2022, each linked to its official announcement.",
      },
      {
        index: "04",
        label: "Reports",
        base: "/reports",
        detail: "Daily sampling snapshots, with weekly and monthly synthesis editions.",
      },
      {
        index: "05",
        label: "About",
        base: "/about",
        detail: "What this paper is, how it is edited each day, and what it is built with.",
      },
    ],
  },
  frontPage: {
    emptyEyebrow: "The Presses Are Cold",
    emptyTitle: "No issue has been published yet.",
    emptyBody: "The front page opens once the first Digest Issue is published.",
    emptyCta: "Visit the archive",
    notPublishedBadge: "Not yet published",
    fallbackNotice: (date) =>
      `Not published today — showing the front page of the most recent issue, ${date}.`,
    leadHeading: "Lead Story",
    itemOf: (itemNo, total, date) => `Item ${itemNo} of ${total} · ${date}`,
    filed: "Filed",
    readItem: "Read the item",
    todaysIssue: "Today's Issue",
    allStories: (count) => `All ${count} stories →`,
    secondaryFooter: (sourceName) => `${sourceName} · read item →`,
  },
  wire: {
    heading: "The Wire",
    note: (shown, total) => `${shown} of ${total} signals`,
    staleBadge: "STALE",
    stale: "An upstream just dropped out — showing the last good signals.",
    viewAll: "View all Signals →",
    empty: "All three Sources returned nothing this hour. The Wire is quiet.",
    filteredEmpty: (label) => `${label} returned no usable signals this hour.`,
    tabs: {
      all: "All",
      github: "GitHub",
      arxiv: "arXiv",
      huggingface: "Hugging Face",
    },
  },
  markets: {
    heading: "Markets",
    indicesHeading: "Global Benchmarks",
    techStocksHeading: "Global AI Tech",
    hotHeading: "A-Share AI-Chain Heat",
    viewAll: "Full markets table →",
    empty: "Market data is unavailable right now.",
    tickerLabel: "Markets",
    conceptsLabel: "Concepts",
    updatedPrefix: "Updated",
    sessionOpen: "Open",
    sessionClosed: "Closed",
    regions: { cn: "CN", hk: "HK", us: "US" },
  },
  releases: {
    metaTitle: "Model Releases — The Tech Ledger",
    metaDescription:
      "A hand-curated timeline of model releases from global and Chinese labs since the ChatGPT era, each linked to its official announcement.",
    eyebrow: "The Archive",
    title: "Releases",
    intro:
      "Every major model release since late 2022, in the order it shipped. Global and Chinese labs, curated by hand, each linked to its official announcement.",
    stats: (releases, labs, from, to) =>
      `${releases} releases · ${labs} labs · ${from} → ${to}`,
    openWeightsStat: (open) => `${open} open-weight releases`,
    emptyArchive: "No releases have been recorded yet.",
    backHome: "← Back to the front page",
    timeline: {
      filterLabel: "Filter by lab",
      filterAria: "Filter the release timeline by lab",
      allLabs: "All labs",
      clearFilter: "Clear filter",
      jumpLabel: "Year",
      allYears: "All",
      entriesSingular: "release",
      entriesPlural: "releases",
      filteredBy: "Filtered by",
      noMatch: "No releases from this lab in the archive yet.",
      openWeights: "Open weights",
      closedWeights: "Closed weights",
      parametersLabel: "Params",
      officialLabel: "Official announcement",
      typeLabels: {
        llm: "Language",
        reasoning: "Reasoning",
        multimodal: "Multimodal",
        image: "Image",
        video: "Video",
        audio: "Audio",
        code: "Code",
        embedding: "Embedding",
      },
    },
  },
  signals: {
    metaTitle: "Signals — The Tech Ledger",
    metaDescription:
      "The complete Wire: every GitHub Trending, arXiv and Hugging Face signal, plus the AI-chain markets table.",
    eyebrow: "The Wire",
    title: "Signals",
    intro:
      "Every signal fetched from three public platforms each hour — code, papers and models. The Markets tab tracks global tech indices, AI core tech stocks and A-share AI-chain heat (refreshed every 3 minutes during trading hours, factual fields only).",
    updated: (wire, markets) => `Wire ${wire} · Markets ${markets}`,
    stale: "An upstream just dropped out — showing the last good Wire.",
    healthHeading: "Source Health",
    feedHeading: "Market Feed",
    feedHealthy: "Market feed healthy (3m refresh when open)",
    feedUnhealthy: "Market feed unavailable",
    statusLabels: {
      ok: "OK",
      error: "Error",
      timeout: "Timeout",
      skipped: "Skipped",
      unknown: "Unknown",
    },
    tabs: {
      all: "All",
      github: "GitHub",
      arxiv: "arXiv",
      huggingface: "Hugging Face",
      markets: "Markets",
    },
    groups: {
      github: "GitHub Trending",
      arxiv: "Latest arXiv papers",
      huggingface: "Hugging Face Trending",
    },
    allHeading: "All signals",
    signalCountLabel: "signals",
    marketCountLabel: "names",
    techStockCountLabel: "equities",
    emptyAll: "All three Sources returned nothing this hour. The Wire is quiet.",
    emptySource: "returned no usable signals this hour.",
    marketsUnavailable:
      "Market data is temporarily unavailable and will refresh automatically.",
    techStocksHeading: "Global AI Tech",
    techColumns: {
      name: "Name",
      region: "Market",
      price: "Price",
      change: "Chg",
      changePercent: "Chg %",
      quote: "Quote",
    },
    marketColumns: {
      rank: "Rank",
      name: "Name",
      change: "Change",
      heat: "Heat",
      concepts: "Concepts",
      quote: "Quote",
    },
    quoteLabel: "Quote →",
    marketsHeading: "Global AI & Tech Markets",
    backHome: "← Back to the front page",
  },
  news: {
    metaDescription:
      "A daily AI industry digest — model releases, AI chips, agents, product adoption, policy and funding. Every item links to its original source.",
    eyebrow: "The News",
    title: "The AI Daily Digest",
    cadence: "Published daily at 10:00",
    issueSummary: (issues, items) => `${plural(issues, "issue")} / ${plural(items, "item")}`,
    latest: (date) => `Latest issue ${date}`,
    rss: "RSS feed ↗",
    itemLanguageNote: "Digest Item pages are published in Chinese.",
    emptyArchive: "No issues have been published yet. The presses are warming up.",
    notPublishedBadge: "Not yet published",
    fallbackNotice: (date) =>
      `Not published today — showing the most recent issue, ${date}.`,
    missing: {
      eyebrow: "Not In The Archive",
      titleNoIssue: (date) => `${date} has no issue`,
      titleInvalidDate: "Invalid date",
      bodyNoIssue:
        "The archive only holds issues that were actually published. Pick another date, or go back to today's issue.",
      bodyInvalidDate:
        "Dates must be a real calendar day in YYYY-MM-DD form. Use the date picker above to choose an issue.",
      backToday: "Back to today",
      openLatest: (date) => `Open the latest issue ${date}`,
      searchAll: (query) => `Search all issues for “${query}”`,
    },
    controls: {
      aria: "Issue management",
      eyebrow: "Archive Desk",
      issuesOnFile: (issues) => `${plural(issues, "issue")} on file`,
      searchView: " · search view",
      dateLabel: "Date",
      sourceLabel: "Source",
      keywordLabel: "Keyword",
      previousAria: "Previous issue (older)",
      nextAria: "Next issue (newer)",
      allDates: "All dates",
      missingDateOption: (date) => `${date} (not published)`,
      itemCountSuffix: (count) => (count > 0 ? ` (${count})` : ""),
      allSources: "All sources",
      placeholder: "Title, summary or source",
      clearAria: "Clear keyword",
      scopeDate: (date) => `Searching within ${date}`,
      scopeAll: "Searching all published issues",
      backToday: "Back to today",
    },
    issueList: {
      issueLabel: (issueNo) => `Issue ${issueNo}`,
      archiveIssue: "Archive issue",
      itemCount: (count) => plural(count, "item"),
      filteredCount: (count) => `${count} after filter`,
      fullIssue: "Full issue",
      filteredOutEyebrow: "Filtered Out",
      filteredOutTitle: (source) => `No items from “${source}” in this issue.`,
      filteredOutBody: (total, sources) =>
        `This issue carries ${plural(total, "item")} from ${plural(sources, "source")}. Clear the source filter to see them all.`,
      viewAllItems: "View all items in this issue",
      originalDate: (date) => `Published ${date}`,
    },
    results: {
      noMatchesEyebrow: "No Matches",
      noMatchesTitle: (query) => `No items match “${query}”.`,
      noMatchesBody: "Keywords match titles, summaries and source names.",
      noMatchesFiltered: " Filters are still applied — clear them one at a time and try again.",
      noMatchesRetry: " Try another word.",
      clearKeyword: "Clear keyword",
      clearSource: "Clear source filter",
      clearDate: "Clear date filter",
      heading: (query) => `“${query}”`,
      summary: (matches, shown, issues) =>
        `${plural(matches, "match", "matches")} · ${shown} shown · ${plural(issues, "issue")}`,
      label: "Search Results",
      within: (date) => `Within ${date} ×`,
      source: (source) => `Source ${source} ×`,
      truncation: (shown) =>
        `Only the first ${shown} matches are rendered; narrow the search with a more specific keyword or a source filter.`,
      groupSummary: (matches) => `${plural(matches, "match", "matches")} · open this issue →`,
    },
  },
  reports: {
    eyebrow: "Archive",
    title: "Reports",
    intro:
      "Daily snapshots of trending signals. Click a marked date to view the report. Weekly and monthly digests aggregate the top stories.",
    todayTitle: "Today's Report",
    notYetGenerated: "Not yet generated",
    weeklyTitle: "Weekly Digest",
    weeklyPending: "Generated Mondays for the prior week",
    monthlyTitle: "Monthly Digest",
    monthlyPending: "Generated month-end for the closing month",
    noSnapshotsNotice:
      "No stored snapshots yet. Reports are generated daily. Showing today's live data below.",
    todayLiveHeading: (date) => `Today's Report — ${date}`,
    calendarPrevAria: "Previous month",
    calendarNextAria: "Next month",
  },
  about: {
    mastheadEyebrow: "The Masthead",
    title: "About The Tech Ledger",
    tagline: "“All the Tech That’s Fit to Print.”",
    established: "Est. June 2026 · Digital Edition",
    brandEyebrow: "The Brand",
    brandHeadlineLine1: "One edition a day.",
    brandHeadlineLine2: "Edited every day.",
    brandItalicSecondLine: true,
    brandLead:
      "The Tech Ledger is a daily broadsheet for the technology industry: a ranked front page, one curated AI digest issue, global tech markets, a model releases timeline, and the reports that connect them. Everything is edited, dated and attributed — so you can close the tab knowing what was worth your attention today.",
    ctaToday: "Today’s edition →",
    ctaArchive: "Browse the archive",
    ctaReports: "Open the reports",
    briefHeading: "The Ledger, in brief",
    briefRows: [
      ["Cadence", "Daily edition"],
      ["Digest", "One curated AI issue"],
      ["Releases", "2022–present, official links"],
      ["Markets", "CN · HK · US tech & AI"],
      ["Edition", "Vol. I · Digital"],
    ],
    missionEyebrow: "The Mission",
    missionDropCap: "T",
    missionLead:
      "he technology landscape moves fast. Every day, thousands of repositories star on GitHub, new models climb Hugging Face, and breakthrough papers land on arXiv. Keeping up usually means checking a dozen tabs, filtering noise, and still missing what matters.",
    missionParagraph2Prefix: "",
    missionParagraph2Strong: "The Tech Ledger",
    missionParagraph2Suffix:
      " gathers these updates onto one page, pairing curated daily AI digests and model release records with live engineering signals and global tech markets — structured with the hierarchy of a daily newspaper.",
    missionParagraph3:
      "Built in the open as an end-to-end engineering project — from zero-key upstream parsers and Workers KV caching to broadsheet typography — The Tech Ledger is equal parts open-source codebase and daily reading utility.",
    howEyebrow: "How It Works",
    howIntro:
      "Once an hour, the Wire pipeline reads three public platform endpoints in parallel, while Markets refresh on a 3-minute window during active trading sessions and curated digests bundle at build time:",
    howStepPrefix: "STEP",
    howSteps: [
      {
        step: "01",
        title: "Read",
        desc: "GitHub Trending HTML, the arXiv export API and Hugging Face's models API are parsed by one adapter each, alongside Tencent Finance and THS market feeds.",
      },
      {
        step: "02",
        title: "Rank",
        desc: "Each Source is normalised within itself, then compared across Sources with a half-life time decay.",
      },
      {
        step: "03",
        title: "Edit",
        desc: "The Wire and Markets become the front page; each published digest triggers a rebuild and captures the day's snapshot report.",
      },
    ],
    howDivider: "Deduplicate & Cache",
    howFootnote:
      "Duplicate stories across sources are merged by URL normalization and title similarity. The Wire is cached in Cloudflare Workers KV on an hourly UTC window and Markets tighten to 3 minutes while exchanges are open; if upstreams fail, the site falls back to the last healthy snapshot rather than caching empty data.",
    stackEyebrow: "The Stack",
    stackItems: [
      { name: "Next.js 16", role: "Framework — SSR, API Routes, App Router", url: "https://nextjs.org" },
      { name: "Tailwind CSS", role: "Styling — utility-first design tokens", url: "https://tailwindcss.com" },
      { name: "Framer Motion", role: "Animation — staggered entry, spring physics", url: "https://framer.com/motion" },
      { name: "Cloudflare Workers", role: "Runtime — edge SSR and API routes via OpenNext", url: "https://workers.cloudflare.com" },
      { name: "Cloudflare Workers KV", role: "Caching — hourly Wire and session-aware Markets windows", url: "https://developers.cloudflare.com/kv/" },
      { name: "DeepSeek", role: "Editorial — weekly and monthly report synthesis", url: "https://www.deepseek.com" },
      { name: "Public endpoints", role: "Data — GitHub, arXiv, Hugging Face, Tencent Finance, THS", url: "https://news.riverkits.com/api" },
      { name: "Lucide", role: "Icons — sharp, minimal, consistent", url: "https://lucide.dev" },
    ],
    editionEyebrow: "Edition",
    editionVol: "Vol. I",
    editionVolRest: "Printed in Digital · Est. June 2026",
    editionPublisherLabel: "Publisher",
    editionPublisherValue: "The Tech Ledger Press",
    editionEditorLabel: "Editor-in-Chief",
    editionEditorValue: "He Wenwan",
    editionSourcePrefix: "Open-source under Apache-2.0 on ",
    editionSourceLinkLabel: "GitHub (HeShen-1/The-Tech-Ledger)",
    editionSourceSuffix: ".",
    editionDesignNote:
      "Designed in the Newsprint tradition — zero radius, sharp geometry, visible grid lines, and typographic hierarchy inspired by print journalism.",
    backCta: "← Back to the Ledger",
  },
  system: {
    skipToContent: "Skip to main content",
    errorEyebrow: "Error",
    errorTitle: "Something went wrong",
    errorBody: "We ran into an unexpected error loading this page. Try reloading.",
    errorRetry: "Try again",
    notFoundEyebrow: "404",
    notFoundTitle: "Page not found",
    notFoundBody: "The page you requested does not exist or has not been published yet.",
    notFoundBackHome: "← Back to the front page",
    topicLabels: {
      llm: "LLM",
      agents: "Agents",
      "open-source": "Open Source",
      chips: "AI Chips",
      infra: "Compute & Infra",
      "embodied-ai": "Embodied AI",
      research: "Research",
      apps: "Applications",
      policy: "Policy",
      funding: "Funding",
      security: "Security",
      business: "Business",
    },
  },
  reportsMeta: {
    title: "Reports — The Tech Ledger",
    description: "Daily snapshots of trending Signals, plus weekly and monthly synthesis editions.",
  },
  aboutMeta: {
    title: "About — The Tech Ledger",
    description:
      "About The Tech Ledger — a real-time technology news aggregator styled as a digital newspaper.",
  },
  apiMeta: {
    title: "API — The Tech Ledger",
    description:
      "The public endpoints behind The Wire and Markets: GitHub Trending, arXiv, Hugging Face, Tencent Finance and THS.",
  },
};

export function getPageCopy(locale: Locale): PageCopy {
  return locale === "en" ? en : zh;
}
