import type { Locale } from "./i18n";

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
    vercel: string;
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
    indexed: (count: number) => string;
    noResults: (query: string) => string;
    resultsLabel: string;
    footerKeys: string;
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
    tagline: "Real-time tech intelligence. No noise. Just signal.",
    poweredBy: "Signals from GitHub Trending, arXiv and Hugging Face. Market data from THS and Eastmoney.",
    sourcesHeading: "Data Sources",
    sources: ["GitHub Trending", "arXiv", "Hugging Face", "THS", "Eastmoney"],
    infoHeading: "Info",
    about: "About",
    api: "API",
    vercel: "Vercel ▲",
    copyright: (year) =>
      `© ${year} The Tech Ledger · Printed in Digital · Edition Vol. I`,
  },
  search: {
    triggerAria: "Search the archive",
    triggerTitle: "Search the archive (Ctrl/⌘ K)",
    panelLabel: "Search the archive",
    closeAria: "Close search",
    eyebrow: "Search",
    placeholder: "Search Digest Items — 标题、摘要或来源",
    loading: "Loading index…",
    error: "Search index unavailable.",
    retry: "Try again",
    emptyHint: "输入关键词开始检索——标题、摘要与来源名都可匹配。",
    indexed: (count) => `${count} Digest Items indexed`,
    noResults: (query) => `No Digest Items match “${query}”.`,
    resultsLabel: "Digest Items",
    footerKeys: "↑↓ navigate · ↵ open · esc close",
    itemCount: (count) => `${count} items`,
    suggestions: ["模型", "芯片", "Agent", "开源"],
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
    tagline: "Real-time tech intelligence. No noise. Just signal.",
    poweredBy: "Signals from GitHub Trending, arXiv and Hugging Face. Market data from THS and Eastmoney.",
    sourcesHeading: "Data Sources",
    sources: ["GitHub Trending", "arXiv", "Hugging Face", "THS", "Eastmoney"],
    infoHeading: "Info",
    about: "About",
    api: "API",
    vercel: "Vercel ▲",
    copyright: (year) =>
      `© ${year} The Tech Ledger · Printed in Digital · Edition Vol. I`,
  },
  search: {
    triggerAria: "Search the archive",
    triggerTitle: "Search the archive (Ctrl/⌘ K)",
    panelLabel: "Search the archive",
    closeAria: "Close search",
    eyebrow: "Search",
    placeholder: "Search Digest Items — title, summary or source",
    loading: "Loading index…",
    error: "Search index unavailable.",
    retry: "Try again",
    emptyHint: "Start typing to search — titles, summaries and source names all match.",
    indexed: (count) => `${count} Digest Items indexed`,
    noResults: (query) => `No Digest Items match “${query}”.`,
    resultsLabel: "Digest Items",
    footerKeys: "↑↓ navigate · ↵ open · esc close",
    itemCount: (count) => `${count} items`,
    suggestions: ["AI", "Agent", "NVIDIA", "OpenAI"],
  },
};

export function getChrome(locale: Locale): ChromeCopy {
  return locale === "en" ? en : zh;
}
