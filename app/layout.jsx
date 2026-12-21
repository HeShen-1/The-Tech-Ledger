export const metadata = {
  title: "本站已迁移至 news.riverkits.com — The Tech Ledger",
  description: "本站在 Vercel 已停止运营，请移步全新地址：https://news.riverkits.com",
  robots: { index: false, follow: true },
  alternates: { canonical: "https://news.riverkits.com/" },
};

const STYLES = `
  *, *::before, *::after { box-sizing: border-box; border-radius: 0 !important; }
  html, body {
    margin: 0;
    padding: 0;
    min-height: 100%;
    background-color: #F9F9F7;
    color: #111111;
    font-family: "Inter", "PingFang SC", "Noto Sans CJK SC", "Microsoft YaHei", system-ui, -apple-system, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  body {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 100vh;
    padding: 24px 16px;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='4' height='4' viewBox='0 0 4 4'%3E%3Cpath fill='%23111111' fill-opacity='0.04' d='M1 3h1v1H1V3zm2-2h1v1H3V1z'%3E%3C/path%3E%3C/svg%3E");
  }
  .card {
    width: 100%;
    max-width: 640px;
    background: #F9F9F7;
    border: 2px solid #111111;
    box-shadow: 6px 6px 0 0 #111111;
    padding: 32px 28px;
  }
  .masthead {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    border-bottom: 2px solid #111111;
    padding-bottom: 14px;
    margin-bottom: 24px;
  }
  .brand {
    font-family: Georgia, "Songti SC", "Noto Serif CJK SC", serif;
    font-size: 20px;
    font-weight: 900;
    letter-spacing: -0.02em;
  }
  .badge {
    display: inline-block;
    border: 1px solid #CC0000;
    color: #CC0000;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    padding: 4px 8px;
  }
  .eyebrow {
    margin: 0 0 10px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.22em;
    text-transform: uppercase;
    color: #CC0000;
  }
  h1 {
    margin: 0 0 16px;
    font-family: Georgia, "Songti SC", "Noto Serif CJK SC", serif;
    font-size: clamp(26px, 4vw, 34px);
    font-weight: 900;
    line-height: 1.25;
  }
  p {
    margin: 0 0 14px;
    font-size: 15px;
    line-height: 1.75;
    color: #333333;
  }
  .en {
    font-size: 13px;
    color: #666666;
    border-top: 1px solid #E5E5E0;
    padding-top: 14px;
    margin-top: 18px;
  }
  .url-box {
    display: block;
    margin: 20px 0;
    padding: 12px 14px;
    border: 1px solid #111111;
    background: #F3F3EE;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 14px;
    font-weight: 700;
    color: #111111;
    text-decoration: none;
    word-break: break-all;
  }
  .url-box:hover { color: #CC0000; }
  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
    margin-top: 22px;
  }
  .btn-primary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 44px;
    padding: 0 22px;
    border: 2px solid #111111;
    background: #111111;
    color: #F9F9F7;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    text-decoration: none;
    transition: transform 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease, color 0.15s ease;
  }
  .btn-primary:hover {
    background: #F9F9F7;
    color: #111111;
    transform: translate(-2px, -2px);
    box-shadow: 4px 4px 0 0 #111111;
  }
  .btn-secondary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 44px;
    padding: 0 14px;
    border: 1px solid #111111;
    background: transparent;
    color: #525252;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.08em;
    cursor: pointer;
  }
  .btn-secondary:hover { color: #111111; background: #F3F3EE; }
  .countdown {
    margin-top: 14px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
    color: #737373;
    letter-spacing: 0.08em;
  }
  @media (prefers-reduced-motion: reduce) {
    .btn-primary { transition: none; }
  }
`;

export default function RootLayout({ children }) {
  return (
    <html lang="zh-CN">
      <head>
        <style dangerouslySetInnerHTML={{ __html: STYLES }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
