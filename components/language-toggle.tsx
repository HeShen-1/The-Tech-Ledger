"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useSyncExternalStore, type MouseEvent } from "react";
import { getChrome } from "@/lib/chrome";
import {
  LOCALE_COOKIE,
  counterpartHref,
  localeFromPathname,
  otherLocale,
  type Locale,
} from "@/lib/i18n";

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

/** The preference is a plain, non-HttpOnly cookie: only the middleware reads it. */
function rememberLocale(locale: Locale) {
  const secure = window.location.protocol === "https:" ? "; secure" : "";
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=${ONE_YEAR_SECONDS}; samesite=lax${secure}`;
}

export function LanguageToggle() {
  const pathname = usePathname();
  const target = counterpartHref(pathname);
  if (target === null) return null;

  // Dynamic pages render the full query on the server. Static pages keep a
  // working link until hydration supplies the browser's query (e.g. ?lab=).
  const props = { href: target, locale: localeFromPathname(pathname) };
  return (
    <Suspense fallback={<ToggleLink {...props} />}>
      <QueryToggleLink {...props} />
    </Suspense>
  );
}

type ToggleLinkProps = { href: string; locale: Locale };

// useSearchParams already subscribes to router and History API changes.
const subscribe = () => () => {};

function QueryToggleLink({ href, locale }: ToggleLinkProps) {
  const params = useSearchParams();
  // Only the dynamic editions know the query at render time. Match the static
  // HTML during hydration, then use the browser's exact query on every route.
  const dynamic = href.endsWith("/news") || href.endsWith("/reports");
  const search = useSyncExternalStore(
    subscribe,
    () => window.location.search,
    () => dynamic && params.size ? `?${params}` : "",
  );
  return <ToggleLink href={href + search} locale={locale} />;
}

function ToggleLink({ href, locale }: ToggleLinkProps) {
  const copy = getChrome(locale).language;
  function activate(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button !== 0 && event.button !== 1) return;
    rememberLocale(otherLocale(locale));
    // A filter can change the URL just before React commits the new href.
    event.currentTarget.search = window.location.search;
  }

  // Use a full document load across root layouts so the proxy sees the cookie.
  return (
    <a
      href={href}
      onClick={activate}
      onAuxClick={activate}
      aria-label={copy.toggleAria}
      title={copy.toggleAria}
      className="flex min-h-[44px] min-w-[44px] items-center justify-center border border-[#111111] px-2 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#111111] transition-colors duration-200 hover:bg-[#111111] hover:text-[#F9F9F7] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
    >
      {copy.toggleLabel}
    </a>
  );
}
