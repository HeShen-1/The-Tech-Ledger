/**
 * Locale plumbing shared by the middleware, the language toggle and page metadata.
 *
 * Chinese is the default edition and keeps the unprefixed URLs; English is additive
 * under `/en`. Only the chrome-heavy routes are mirrored — detail pages (Digest Items,
 * Report pages) stay Chinese-only, so `basePathFromPathname` returns null for them and
 * everything downstream (redirects, toggle, hreflang) simply does nothing.
 *
 * Pure module: no `next/*` and no `node:*`. The middleware runs on the edge runtime
 * and the toggle is a client component, so both import from here.
 */

export const LOCALES = ["zh", "en"] as const;
export type Locale = (typeof LOCALES)[number];

/** Preference cookie written by the language toggle; read only by the middleware. */
export const LOCALE_COOKIE = "ledger-lang";

/** Route bases that exist in both editions. `/` is the front page. */
export const MIRRORED_BASES = ["/", "/news", "/signals", "/releases", "/reports", "/about", "/api"] as const;
export type MirroredBase = (typeof MIRRORED_BASES)[number];

export function otherLocale(locale: Locale): Locale {
  return locale === "zh" ? "en" : "zh";
}

export function isLocale(value: string | null | undefined): value is Locale {
  return value === "zh" || value === "en";
}

/** Strip trailing slashes (but keep the root) so `/news/` and `/news` compare equal. */
function normalize(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.replace(/\/+$/, "") || "/";
  }
  return pathname;
}

/** `/en` and `/en/...` are English; every other path (including `/enigma`) is Chinese. */
export function localeFromPathname(pathname: string): Locale {
  const path = normalize(pathname);
  return path === "/en" || path.startsWith("/en/") ? "en" : "zh";
}

/** Shared base path for a mirrored route, or null when the route has no counterpart. */
export function basePathFromPathname(pathname: string): MirroredBase | null {
  const path = normalize(pathname);
  const candidate = path === "/en" ? "/" : path.startsWith("/en/") ? path.slice(3) : path;
  return (MIRRORED_BASES as readonly string[]).includes(candidate)
    ? (candidate as MirroredBase)
    : null;
}

/** `localizedHref("en", "/news")` → `/en/news`; Chinese keeps the bare path. */
export function localizedHref(locale: Locale, base: MirroredBase): string {
  if (locale === "zh") return base;
  return base === "/" ? "/en" : `/en${base}`;
}

/** The same page in the other edition, or null for Chinese-only detail pages. */
export function counterpartHref(pathname: string): string | null {
  const base = basePathFromPathname(pathname);
  if (base === null) return null;
  return localizedHref(otherLocale(localeFromPathname(pathname)), base);
}

/**
 * Where a remembered preference sends a mirrored request.
 *
 * Null means "stay": either the request already matches the preference, or the route
 * is not mirrored. No preference (first visit) therefore never redirects.
 */
export function preferenceTarget(pathname: string, preference: Locale): string | null {
  const base = basePathFromPathname(pathname);
  if (base === null) return null;
  if (localeFromPathname(pathname) === preference) return null;
  return localizedHref(preference, base);
}
