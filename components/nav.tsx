"use client";

import { Github, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { getChrome } from "@/lib/chrome";
import { localizedHref, type Locale } from "@/lib/i18n";
import { LanguageToggle } from "./language-toggle";
import { LiveIndicator } from "./live-indicator";
import { SearchOverlay } from "./search-overlay";

// Keep the server markup stable until the browser can supply the edition details.
const subscribe = () => () => {};

function cachedCity() {
  try {
    return window.sessionStorage.getItem("ledger-city");
  } catch {
    return null;
  }
}

function isCurrent(pathname: string, href: string): boolean {
  if (pathname === href) return true;
  // The English front page lives at /en, not /en/, so guard the prefix check.
  return pathname.startsWith(`${href}/`);
}

/**
 * The nav is locale-aware twice over: labels come from the chrome dictionary, and
 * every href is prefixed for the English edition. The language toggle sits with the
 * other global controls; it renders on mirrored pages only.
 */
export function Nav({ locale }: { locale: Locale }) {
  const copy = getChrome(locale);
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const savedCity = useSyncExternalStore(subscribe, cachedCity, () => null);
  const [city, setCity] = useState<string | null>(null);
  const dateLabel = useSyncExternalStore(subscribe, () => new Date().toLocaleDateString("en-US"), () => "");
  const pathname = usePathname();
  const [navigation, setNavigation] = useState<{ from: string; to: string } | null>(null);

  if (navigation && navigation.from !== pathname) setNavigation(null);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const links = [
    { href: localizedHref(locale, "/news"), label: copy.nav.news },
    { href: localizedHref(locale, "/signals"), label: copy.nav.signals },
    { href: localizedHref(locale, "/releases"), label: copy.nav.releases },
    { href: localizedHref(locale, "/reports"), label: copy.nav.reports },
    { href: localizedHref(locale, "/about"), label: copy.nav.about },
  ];
  const homeHref = localizedHref(locale, "/");

  useEffect(() => {
    if (cachedCity()) return;
    const controller = new AbortController();
    fetch("https://ipapi.co/json/", { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { city?: unknown } | null) => {
        if (d && typeof d.city === "string" && d.city.trim()) {
          const nextCity = d.city.trim();
          setCity(nextCity);
          try {
            window.sessionStorage.setItem("ledger-city", nextCity);
          } catch {
            // ignore storage errors
          }
        }
      })
      .catch(() => {}); // keep default
    return () => controller.abort();
  }, []);

  return (
    <header
      className="fixed top-0 left-0 right-0 z-40"
      style={{
        backgroundColor: "#F9F9F7",
        backgroundImage: `url('/cardboard-flat.png')`,
        backgroundRepeat: "repeat",
      }}
    >
      <div
        aria-hidden="true"
        className={`absolute bottom-0 left-0 right-0 h-px bg-[#111111] transition-opacity duration-150 ${
          scrolled ? "opacity-100" : "opacity-0"
        }`}
      />

      <nav
        className="mx-auto flex max-w-screen-xl items-center justify-between gap-3 px-4 py-4"
        aria-label={copy.nav.mainAria}
      >
        <div className="flex min-w-0 items-center gap-3 lg:gap-8">
          <Link
            href={homeHref}
            prefetch={false}
            className="inline-flex min-h-[44px] items-center font-serif text-base font-black tracking-tight text-[#111111] whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111] sm:text-lg"
            aria-label={copy.nav.homeAria}
          >
            THE TECH LEDGER
          </Link>
          <div className="hidden items-center gap-3 lg:flex border border-[#111111] px-3 py-1">
            <div className="h-4 w-px bg-[#E5E5E0]" />
            <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-[#737373]">
              Vol. I{dateLabel ? <> &nbsp;|&nbsp; {dateLabel}</> : null} &nbsp;|&nbsp; {city ?? savedCity ?? "New York"} Edition
            </span>
          </div>
          <div className="hidden gap-6 md:flex">
            {links.map((l) => {
              const current = isCurrent(pathname, l.href);
              const pending = navigation?.to === l.href && !current;
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  prefetch={false}
                  onNavigate={() => {
                    if (!current) setNavigation({ from: pathname, to: l.href });
                  }}
                  aria-current={current ? "page" : undefined}
                  aria-busy={pending || undefined}
                  className={`inline-flex min-h-[44px] items-center font-mono text-[10px] font-bold uppercase tracking-[0.15em] transition-colors duration-150 hover:text-[#CC0000] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111] ${
                    current
                      ? "text-[#111111] underline decoration-[#111111] decoration-2 underline-offset-[6px]"
                      : pending
                        ? "text-[#CC0000] underline decoration-[#CC0000] decoration-2 underline-offset-[6px]"
                        : "text-[#737373]"
                  }`}
                >
                  {l.label}
                </Link>
              );
            })}
          </div>
        </div>

        <div className="flex flex-shrink-0 items-center gap-2 sm:gap-3">
          <LanguageToggle />
          <SearchOverlay locale={locale} />
          <a
            href="https://github.com/HeShen-1/The-Tech-Ledger"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden min-h-[44px] min-w-[44px] items-center justify-center text-[#111111] transition-colors duration-200 hover:text-[#CC0000] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111] sm:flex"
            aria-label={copy.nav.githubAria}
          >
            <Github className="h-5 w-5" />
          </a>
          <span className="hidden sm:block">
            <LiveIndicator />
          </span>
          <button
            type="button"
            onClick={() => setOpen(!open)}
            className="md:hidden min-h-[44px] min-w-[44px] flex items-center justify-center border border-[#111111] bg-transparent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
            aria-label={open ? copy.nav.menuClose : copy.nav.menuOpen}
            aria-expanded={open}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>

      {/* Mobile menu */}
      {open && (
        <div
          className="border-b border-[#111111] md:hidden"
          style={{
            backgroundColor: "#F9F9F7",
            backgroundImage: `url('/cardboard-flat.png')`,
            backgroundRepeat: "repeat",
          }}
        >
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              prefetch={false}
              onClick={() => setOpen(false)}
              aria-current={isCurrent(pathname, l.href) ? "page" : undefined}
              className={`flex min-h-[44px] items-center border-t border-[#E5E5E0] px-4 py-3 font-mono text-xs font-bold uppercase tracking-[0.15em] transition-colors hover:bg-[#F5F5F5] hover:text-[#CC0000] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#111111] ${
                isCurrent(pathname, l.href) ? "text-[#111111]" : "text-[#737373]"
              }`}
            >
              {l.label}
            </Link>
          ))}
        </div>
      )}
    </header>
  );
}
