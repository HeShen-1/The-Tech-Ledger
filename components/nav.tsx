"use client";

import { motion, useScroll, useTransform } from "framer-motion";
import { Github, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { getChrome } from "@/lib/chrome";
import { localizedHref, type Locale } from "@/lib/i18n";
import { LanguageToggle } from "./language-toggle";
import { LiveIndicator } from "./live-indicator";
import { SearchOverlay } from "./search-overlay";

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
  const { scrollY } = useScroll();
  const borderOpacity = useTransform(scrollY, [0, 50], [0, 1]);
  const [open, setOpen] = useState(false);
  const [city, setCity] = useState("New York");
  const pathname = usePathname();
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  const links = [
    { href: localizedHref(locale, "/news"), label: copy.nav.news },
    { href: localizedHref(locale, "/signals"), label: copy.nav.signals },
    { href: localizedHref(locale, "/releases"), label: copy.nav.releases },
    { href: localizedHref(locale, "/reports"), label: copy.nav.reports },
    { href: localizedHref(locale, "/about"), label: copy.nav.about },
  ];
  const homeHref = localizedHref(locale, "/");

  useEffect(() => {
    try {
      const cached = window.sessionStorage.getItem("ledger-city");
      if (cached) {
        setCity(cached);
        return;
      }
    } catch {
      // sessionStorage may be unavailable
    }
    fetch("https://ipapi.co/json/")
      .then((r) => r.json())
      .then((d) => {
        if (d.city) {
          setCity(d.city);
          try {
            window.sessionStorage.setItem("ledger-city", String(d.city));
          } catch {
            // ignore storage errors
          }
        }
      })
      .catch(() => {}); // keep default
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
      <motion.div
        className="absolute bottom-0 left-0 right-0 h-px bg-[#111111]"
        style={{ opacity: borderOpacity }}
      />

      <nav
        className="mx-auto flex max-w-screen-xl items-center justify-between gap-3 px-4 py-4"
        aria-label={copy.nav.mainAria}
      >
        <div className="flex min-w-0 items-center gap-3 lg:gap-8">
          <Link
            href={homeHref}
            className="font-serif text-base font-black tracking-tight text-[#111111] whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111] sm:text-lg"
            aria-label={copy.nav.homeAria}
          >
            THE TECH LEDGER
          </Link>
          <div className="hidden items-center gap-3 lg:flex border border-[#111111] px-3 py-1">
            <div className="h-4 w-px bg-[#E5E5E0]" />
            <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-[#737373]">
              Vol. 1 &nbsp;|&nbsp; {new Date().toLocaleDateString("en-US", { year: "numeric", month: "numeric", day: "numeric" })} &nbsp;|&nbsp; {city} Edition
            </span>
          </div>
          <div className="hidden gap-6 md:flex">
            {links.map((l) => {
              const current = isCurrent(pathname, l.href);
              const pending = pendingHref === l.href && !current;
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  onClick={() => {
                    if (!current) setPendingHref(l.href);
                  }}
                  aria-current={current ? "page" : undefined}
                  aria-busy={pending || undefined}
                  className={`font-mono text-[10px] font-bold uppercase tracking-[0.15em] transition-colors duration-150 hover:text-[#CC0000] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111] ${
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
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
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
              onClick={() => setOpen(false)}
              aria-current={isCurrent(pathname, l.href) ? "page" : undefined}
              className={`block border-t border-[#E5E5E0] px-4 py-4 font-mono text-xs font-bold uppercase tracking-[0.15em] transition-colors hover:bg-[#F5F5F5] hover:text-[#CC0000] ${
                isCurrent(pathname, l.href) ? "text-[#111111]" : "text-[#737373]"
              }`}
            >
              {l.label}
            </Link>
          ))}
        </motion.div>
      )}
    </header>
  );
}
