"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type MouseEvent } from "react";
import { getChrome } from "@/lib/chrome";
import {
  LOCALE_COOKIE,
  counterpartHref,
  localeFromPathname,
  type Locale,
} from "@/lib/i18n";

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

/** The preference is a plain, non-HttpOnly cookie: only the middleware reads it. */
function rememberLocale(locale: Locale) {
  const secure = window.location.protocol === "https:" ? "; secure" : "";
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=${ONE_YEAR_SECONDS}; samesite=lax${secure}`;
}

/**
 * Switches the current page to its counterpart and remembers the choice.
 *
 * The switch is a full document load on purpose: the two editions have different
 * root layouts, and the middleware needs to see the new cookie on the request. The
 * plain href keeps the control working without JavaScript (the preference is just
 * not stored). Chinese-only detail pages have no counterpart, so it renders nothing.
 */
export function LanguageToggle() {
  const pathname = usePathname();
  const target = counterpartHref(pathname);
  const current = localeFromPathname(pathname);
  const copy = getChrome(current).language;
  const [switching, setSwitching] = useState(false);

  if (target === null) return null;
  const targetLocale: Locale = current === "en" ? "zh" : "en";

  function onClick(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (switching) return;
    setSwitching(true);
    rememberLocale(targetLocale);
    // Keep news filters and anchor fragments across editions.
    window.location.assign(`${target}${window.location.search}${window.location.hash}`);
  }

  return (
    <Link
      href={target}
      prefetch={false}
      onClick={onClick}
      aria-label={copy.toggleAria}
      aria-busy={switching}
      title={copy.toggleAria}
      className={`flex min-h-[44px] min-w-[44px] items-center justify-center border border-[#111111] px-2 font-mono text-[10px] font-bold uppercase tracking-[0.1em] transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111] ${
        switching
          ? "bg-[#111111] text-[#F9F9F7] opacity-75"
          : "text-[#111111] hover:bg-[#111111] hover:text-[#F9F9F7]"
      }`}
    >
      {copy.toggleLabel}
    </Link>
  );
}
