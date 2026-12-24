import { Newspaper } from "lucide-react";
import Link from "next/link";
import { getChrome } from "@/lib/chrome";
import { localizedHref, type Locale } from "@/lib/i18n";

export function Footer({ locale }: { locale: Locale }) {
  const { footer } = getChrome(locale);
  const internalLinks = [
    { label: footer.about, href: localizedHref(locale, "/about") },
    { label: footer.api, href: localizedHref(locale, "/api") },
  ];
  const linkClass =
    "inline-flex min-h-[44px] items-center font-mono text-[11px] text-[#A3A3A3] transition-colors duration-200 hover:text-[#F9F9F7] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F9F9F7]";

  return (
    <footer className="border-t-4 border-[#111111] bg-[#111111]">
      <div className="mx-auto max-w-screen-xl px-4 py-14">
        <div className="flex flex-col gap-10 sm:flex-row sm:justify-between">
          {/* Brand */}
          <div className="max-w-xs">
            <div className="mb-4 flex items-center gap-2">
              <Newspaper className="h-5 w-5 text-[#F9F9F7]" strokeWidth={1.5} aria-hidden="true" />
              <p className="font-serif text-lg font-black text-[#F9F9F7]">THE TECH LEDGER</p>
            </div>
            <p className="font-body text-sm leading-relaxed text-[#A3A3A3]">
              {footer.tagline}
              <br />
              {footer.poweredBy}
            </p>
          </div>

          {/* Links */}
          <div className="flex gap-12">
            <div>
              <p className="mb-4 border-l-2 border-[#CC0000] pl-2 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#F9F9F7]">
                {footer.sourcesHeading}
              </p>
              <ul className="space-y-2">
                {footer.sources.map((source) => (
                  <li key={source}>
                    <span className="font-mono text-[11px] text-[#A3A3A3]">{source}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="mb-2 border-l-2 border-[#CC0000] pl-2 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#F9F9F7]">
                {footer.infoHeading}
              </p>
              <ul>
                {internalLinks.map(({ label, href }) => (
                  <li key={label}>
                    <Link href={href} prefetch={false} className={linkClass}>
                      {label}
                    </Link>
                  </li>
                ))}
                <li>
                  <a
                    href="https://workers.cloudflare.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={linkClass}
                  >
                    {footer.cloudflare}
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-12 border-t border-[#404040] pt-6 text-center font-mono text-[10px] uppercase tracking-[0.15em] text-[#737373]">
          {footer.copyright(new Date().getUTCFullYear())}
        </div>
      </div>
    </footer>
  );
}
