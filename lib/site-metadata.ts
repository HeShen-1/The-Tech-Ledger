import type { Metadata } from "next";

/**
 * Metadata shared by both root layouts. `metadataBase` is what turns the relative
 * hreflang/canonical paths into absolute URLs; without it Next falls back to
 * localhost. Override with NEXT_PUBLIC_SITE_URL when the deployment moves.
 */
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://the-tech-ledger.vercel.app";

export const siteMetadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "The Tech Ledger — Daily Tech Intelligence",
  description:
    "A daily technology ledger: one curated AI digest issue per day, printed as a broadsheet front page.",
  openGraph: {
    title: "The Tech Ledger — Daily Tech Intelligence",
    description: "One curated AI digest issue per day. No noise. Just signal.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "The Tech Ledger",
    description: "Daily tech intelligence. No noise. Just signal.",
  },
  alternates: {
    types: {
      "application/rss+xml": "/feed/digest.xml",
    },
  },
};
