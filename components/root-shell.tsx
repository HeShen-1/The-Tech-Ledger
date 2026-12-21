import { Inter, JetBrains_Mono, Lora, Playfair_Display } from "next/font/google";
import type { ReactNode } from "react";
import { Footer } from "@/components/footer";
import { Nav } from "@/components/nav";
import { ScrollProgress } from "@/components/scroll-progress";
import type { Locale } from "@/lib/i18n";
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
  return (
    <html
      lang={lang}
      className={`${playfair.variable} ${lora.variable} ${inter.variable} ${jetbrainsMono.variable} scroll-smooth`}
    >
      <body
        className="min-h-screen antialiased"
        style={{
          fontFamily: "var(--font-sans)",
          backgroundColor: "#F9F9F7",
          color: "#111111",
          backgroundImage: `url('/beige-paper.png'), url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='4' height='4' viewBox='0 0 4 4'%3E%3Cpath fill='%23111111' fill-opacity='0.04' d='M1 3h1v1H1V3zm2-2h1v1H3V1z'%3E%3C/path%3E%3C/svg%3E")`,
          backgroundRepeat: "repeat, repeat",
        }}
      >
        <ScrollProgress />
        <Nav locale={locale} />
        {children}
        <Footer locale={locale} />
      </body>
    </html>
  );
}
