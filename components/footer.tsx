import { Newspaper } from "lucide-react";
import { getChrome } from "@/lib/chrome";
import { localizedHref, type Locale } from "@/lib/i18n";

export function Footer({ locale }: { locale: Locale }) {
  const { footer } = getChrome(locale);
  const infoLinks = [
    { label: footer.about, href: localizedHref(locale, "/about") },
    { label: footer.api, href: localizedHref(locale, "/api") },
    { label: footer.vercel, href: "https://vercel.com" },
  ];

  return (
    <footer id="about" className="border-t-4 border-[#111111] bg-[#111111]">
      <div className="mx-auto max-w-screen-xl px-4 py-14">
        <div className="flex flex-col gap-10 sm:flex-row sm:justify-between">
          {/* Brand */}
          <div className="max-w-xs">
            <div className="mb-4 flex items-center gap-2">
              <Newspaper className="h-5 w-5 text-[#F9F9F7]" strokeWidth={1.5} />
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
              <p className="mb-4 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#CC0000]">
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
              <p className="mb-4 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#CC0000]">
                {footer.infoHeading}
              </p>
              <ul className="space-y-2">
                {infoLinks.map(({ label, href }) => (
                  <li key={label}>
                    <a
                      href={href}
                      className="font-mono text-[11px] text-[#A3A3A3] transition-colors duration-200 hover:text-[#F9F9F7]"
                    >
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-12 border-t border-[#404040] pt-6 text-center font-mono text-[10px] uppercase tracking-[0.15em] text-[#737373]">
          {footer.copyright(new Date().getFullYear())}
        </div>
      </div>
    </footer>
  );
}
