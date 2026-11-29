import type { Metadata } from "next";
import { localizedHref, type Locale, type MirroredBase } from "./i18n.ts";

interface AlternateOptions {
  /** Query string shared by both editions, already normalised and without the leading `?`. */
  query?: string;
  /** Keep the site-wide RSS autodiscovery link in the head (page metadata replaces the layout's). */
  includeFeed?: boolean;
}

/**
 * `hreflang` alternates for a mirrored pair plus a self-canonical.
 *
 * Relative paths resolve against the layout's `metadataBase`, so the emitted URLs are
 * absolute in the built HTML.
 */
export function bilingualAlternates(
  locale: Locale,
  base: MirroredBase,
  { query, includeFeed = true }: AlternateOptions = {},
): Metadata["alternates"] {
  const suffix = query ? `?${query}` : "";
  const zh = `${localizedHref("zh", base)}${suffix}`;
  const en = `${localizedHref("en", base)}${suffix}`;
  return {
    canonical: locale === "en" ? en : zh,
    languages: {
      "zh-CN": zh,
      en,
      "x-default": zh,
    },
    ...(includeFeed
      ? { types: { "application/rss+xml": "/feed/digest.xml" } }
      : {}),
  };
}
