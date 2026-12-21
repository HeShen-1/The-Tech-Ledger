import type { Locale } from "./i18n.ts";

/**
 * Chrome copy: everything that renders around a page (nav, footer, search overlay,
 * the language toggle). Shared by client components, so this module must stay free
 * of `node:*` and `next/server` imports.
 *
 * The Chinese edition keeps the broadsheet's English chrome labels on purpose; only
 * page copy under `/en` is translated here. Page-level copy lives in `page-copy.ts`.
 */

export interface ChromeCopy {
  language: {
    /** Label on the toggle: the language it switches to. */
    toggleLabel: string;
    toggleAria: string;
  };
  nav: {
    news: string;
    signals: string;
    releases: string;
    reports: string;
    about: string;
    homeAria: string;
    githubAria: string;
    menuOpen: string;
    menuClose: string;
    mainAria: string;
  };
  footer: {
    tagline: string;
    poweredBy: string;
    sourcesHeading: string;
    sources: string[];
    infoHeading: string;
    about: string;
    api: string;
    cloudflare: string;
    copyright: (year: number) => string;
  };
  search: {
    triggerAria: string;
    triggerTitle: string;
    panelLabel: string;
    closeAria: string;
    eyebrow: string;
    placeholder: string;
    loading: string;
    error: string;
    retry: string;
    emptyHint: string;
    /** 索引里两类条目各有多少 */
    indexed: (digests: number, releases: number) => string;
    noResults: (query: string) => string;
    /** 结果分组标题，按 kind 区分 */
    groups: { digest: string; release: string };
    footerHints: { navigate: string; open: string; close: string };
    itemCount: (count: number) => string;
    suggestions: string[];
  };
}

const zh: ChromeCopy = {
  language: {
    toggleLabel: "EN",
    toggleAria: "Switch to English",
  },
  nav: {
    news: "News",
    signals: "Signals",
    releases: "Releases",
    reports: "Reports",
    about: "About",
    homeAria: "The Tech Ledger — home",
    githubAria: "View source on GitHub",
    menuOpen: "Open menu",
    menuClose: "Close menu",
    mainAria: "Main navigation",
  },
  footer: {
    tagline: "Daily tech intelligence, printed in digital.",
    poweredBy: "Signals from GitHub Trending, arXiv and Hugging Face. Market data from Tencent Finance and THS.",
    sourcesHeading: "Data Sources",
    sources: ["GitHub Trending", "arXiv", "Hugging Face", "Tencent Finance", "THS"],
    infoHeading: "Info",
    about: "About",
    api: "API",
    cloudflare: "Cloudflare Workers",
    copyright: (year) =>
      `© ${year} The Tech Ledger · Printed in Digital · Edition Vol. I`,
  },
  search: {
    triggerAria: "Search the archive",
    triggerTitle: "Search the archive (Ctrl/⌘ K)",
    panelLabel: "Search the archive",
    closeAria: "Close search",
    eyebrow: "Search",
    placeholder: "检索日报条目与模型发布 — 标题、摘要、来源、模型或实验室",
    loading: "Loading index…",
    error: "Search index unavailable.",
    retry: "Try again",
    emptyHint:
      "输入关键词开始检索——日报条目的标题、摘要、来源，以及模型发布的模型名、实验室与短注都可匹配。",
    indexed: (digests, releases) =>
      `已索引 ${digests} 条日报条目 · ${releases} 条模型发布`,
    noResults: (query) => `没有找到与「${query}」匹配的日报条目或模型发布。`,
    groups: { digest: "日报条目", release: "模型发布" },
    footerHints: { navigate: "选择", open: "打开", close: "关闭" },
    itemCount: (count) => `${count} 条结果`,
    suggestions: ["模型", "芯片", "Agent", "OpenAI"],
  },
};

const en: ChromeCopy = {
  language: {
    toggleLabel: "中文",
    toggleAria: "Switch to Chinese",
  },
  nav: {
    news: "News",
    signals: "Signals",
    releases: "Releases",
    reports: "Reports",
    about: "About",
    homeAria: "The Tech Ledger — home",
    githubAria: "View source on GitHub",
    menuOpen: "Open menu",
    menuClose: "Close menu",
    mainAria: "Main navigation",
  },
  footer: {
    tagline: "Daily tech intelligence, printed in digital.",
    poweredBy: "Signals from GitHub Trending, arXiv and Hugging Face. Market data from Tencent Finance and THS.",
    sourcesHeading: "Data Sources",
    sources: ["GitHub Trending", "arXiv", "Hugging Face", "Tencent Finance", "THS"],
    infoHeading: "Info",
    about: "About",
    api: "API",
    cloudflare: "Cloudflare Workers",
    copyright: (year) =>
      `© ${year} The Tech Ledger · Printed in Digital · Edition Vol. I`,
  },
  search: {
    triggerAria: "Search the archive",
    triggerTitle: "Search the archive (Ctrl/⌘ K)",
    panelLabel: "Search the archive",
    closeAria: "Close search",
    eyebrow: "Search",
    placeholder: "Search Digest Items and Model Releases — title, summary, source, model or lab",
    loading: "Loading index…",
    error: "Search index unavailable.",
    retry: "Try again",
    emptyHint:
      "Start typing — Digest Item titles, summaries and sources, plus Model Release names, labs and notes all match.",
    indexed: (digests, releases) =>
      `${digests} Digest Items · ${releases} Model Releases indexed`,
    noResults: (query) => `No Digest Items or Model Releases match “${query}”.`,
    groups: { digest: "Digest Items", release: "Model Releases" },
    footerHints: { navigate: "Navigate", open: "Open", close: "Close" },
    itemCount: (count) => `${count} results`,
    suggestions: ["GPT", "Claude", "DeepSeek", "OpenAI"],
  },
};

export function getChrome(locale: Locale): ChromeCopy {
  return locale === "en" ? en : zh;
}
