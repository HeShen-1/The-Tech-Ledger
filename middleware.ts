import { NextResponse, type NextRequest } from "next/server";
import { LOCALE_COOKIE, isLocale, preferenceTarget } from "@/lib/i18n";

/**
 * 两件事，都在渲染之前发生：
 *
 * 1. 路径里的日期/周/月如果格式或日历上不合法，返回真正的 404。页面里的 notFound()
 *    在流式渲染下会先 flush 文档头，状态码仍是 200（软 404），这里在渲染之前拦掉。
 *    合法的但尚无数据的日期仍交给页面处理。
 * 2. 有语言偏好 cookie 时，把镜像路由（见 lib/i18n 的 MIRRORED_BASES）送到对应语言的
 *    版本；没有 cookie 的首访、以及只有中文的详情页一律不跳转，因此不会有首访语言
 *    重定向，也不会出现重定向环。
 *
 * 不 import lib/reports：它拉进 KV 与 node:crypto，不能进 edge runtime。
 */

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const WEEK_RE = /^(\d{4})-W(\d{2})$/;
const MONTH_RE = /^(\d{4})-(\d{2})$/;

function isRealDate(value: string): boolean {
  const match = DATE_RE.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function isoWeeksInYear(year: number): number {
  const lastWeek = isoWeekKey(new Date(Date.UTC(year, 11, 28)));
  return Number(lastWeek.slice(-2));
}

function isoWeekKey(date: Date): string {
  const clone = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
  const dayNumber = clone.getUTCDay() || 7;
  clone.setUTCDate(clone.getUTCDate() + 4 - dayNumber);
  const isoYear = clone.getUTCFullYear();
  const yearStart = Date.UTC(isoYear, 0, 1);
  const week = Math.ceil(((clone.getTime() - yearStart) / 86_400_000 + 1) / 7);
  return `${isoYear}-W${String(week).padStart(2, "0")}`;
}

function isValidWeek(value: string): boolean {
  const match = WEEK_RE.exec(value);
  if (!match) return false;
  const week = Number(match[2]);
  return week >= 1 && week <= isoWeeksInYear(Number(match[1]));
}

function isValidMonth(value: string): boolean {
  const match = MONTH_RE.exec(value);
  if (!match) return false;
  const month = Number(match[2]);
  return month >= 1 && month <= 12;
}

function notFound(): NextResponse {
  const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>404 · The Tech Ledger</title>
<style>
body{background:#F9F9F7;color:#111111;font-family:Georgia,serif;margin:10vh auto;padding:0 1rem;max-width:36rem}
main{border-top:4px solid;padding:1rem 0}a{color:inherit;display:inline-block;line-height:44px}
</style></head><body><main>The Tech Ledger
<h1>404 · 未找到报告</h1><a href="/">返回头版</a></main></body></html>`;
  return new NextResponse(html, {
    status: 404,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/reports/") && pathname !== "/reports/") {
    const path = pathname.slice("/reports/".length);
    const [kind, period, extra] = path.split("/");
    if (kind === "weekly" || kind === "monthly") {
      if (!period || extra !== undefined) return notFound();
      if (kind === "weekly" ? !isValidWeek(period) : !isValidMonth(period)) return notFound();
    } else if (!isRealDate(path)) {
      return notFound();
    }
  }

  // 只在真的有偏好时跳转；307 不缓存，改偏好后立刻生效。
  const preference = request.cookies.get(LOCALE_COOKIE)?.value;
  if (isLocale(preference)) {
    const target = preferenceTarget(pathname, preference);
    if (target !== null) {
      const url = request.nextUrl.clone();
      url.pathname = target;
      return NextResponse.redirect(url);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/news",
    "/signals",
    "/releases",
    "/about",
    "/api",
    "/reports",
    "/reports/:path*",
    "/en",
    "/en/:path*",
  ],
};
