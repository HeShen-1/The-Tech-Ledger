import {
  Inter,
  JetBrains_Mono,
  Lora,
  Noto_Sans_SC,
  Noto_Serif_SC,
  Playfair_Display,
} from "next/font/google";
import type { ReactNode } from "react";
import { Footer } from "@/components/footer";
import { Nav } from "@/components/nav";
import { ScrollProgress } from "@/components/scroll-progress";
import type { Locale } from "@/lib/i18n";
import { getPageCopy } from "@/lib/page-copy";
import { validateConfig } from "@/lib/startup";

validateConfig();

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-serif",
  display: "swap",
});

const lora = Lora({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

const notoSerifSC = Noto_Serif_SC({
  weight: ["700", "900"],
  variable: "--font-serif-sc",
  display: "swap",
  preload: false,
});

const notoSansSC = Noto_Sans_SC({
  weight: ["400", "500", "700"],
  variable: "--font-sans-sc",
  display: "swap",
  preload: false,
});

interface RootShellProps {
  lang: string;
  locale: Locale;
  children: ReactNode;
}

/**
 * Shared root document. Each route group renders its own `<html>`/`<body>` so the
 * `lang` attribute and the chrome join the edition: `(zh)` at the unprefixed URLs,
 * `(en)` under `/en`. Nav and Footer live here instead of in every page.
 */
export function RootShell({ lang, locale, children }: RootShellProps) {
  const copy = getPageCopy(locale).system;

  return (
    <html
      lang={lang}
      className={`${playfair.variable} ${lora.variable} ${inter.variable} ${jetbrainsMono.variable} ${notoSerifSC.variable} ${notoSansSC.variable} scroll-smooth`}
    >
      <body
        className="min-h-screen font-sans antialiased"
        style={{
          backgroundColor: "#F9F9F7",
          color: "#111111",
          backgroundImage: `url('/beige-paper.png'), url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='4' height='4' viewBox='0 0 4 4'%3E%3Cpath fill='%23111111' fill-opacity='0.04' d='M1 3h1v1H1V3zm2-2h1v1H3V1z'%3E%3C/path%3E%3C/svg%3E")`,
          backgroundRepeat: "repeat, repeat",
        }}
      >
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:inline-flex focus:min-h-[44px] focus:items-center focus:border-2 focus:border-[#111111] focus:bg-[#F9F9F7] focus:px-4 focus:py-2 focus:font-mono focus:text-xs focus:font-bold focus:uppercase focus:text-[#111111] focus:shadow-[4px_4px_0_0_#111111]"
        >
          {copy.skipToContent}
        </a>
        <ScrollProgress />
        <Nav locale={locale} />
        <div id="main-content" tabIndex={-1} className="outline-none">
          {children}
        </div>
        <Footer locale={locale} />
      </body>
    </html>
  );
}
