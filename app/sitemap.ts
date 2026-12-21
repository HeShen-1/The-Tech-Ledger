import type { MetadataRoute } from "next";
import { digestItemHref, getAllDigests } from "@/lib/digest";
import { LOCALES, MIRRORED_BASES, localizedHref } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site-metadata";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = MIRRORED_BASES.flatMap((base) =>
    LOCALES.map((locale) => localizedHref(locale, base)),
  );
  const items = getAllDigests().flatMap(({ date, items }) =>
    items.map(({ n }) => digestItemHref(date, n)),
  );
  return [...pages, ...items].map((path) => ({ url: new URL(path, SITE_URL).href }));
}
