import { NextResponse, type NextRequest } from "next/server";

/**
 * 只做一件事：路径里的日期/周/月如果格式或日历上不合法，返回真正的 404。
 *
 * 页面里的 notFound() 在流式渲染下会先flush文档头，状态码仍是 200（软 404），
 * 这里在渲染之前拦掉。合法的但尚无数据的日期仍交给页面处理。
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
  return new NextResponse("404 Not Found", {
    status: 404,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const date = pathname.match(/^\/reports\/([^/]+)$/)?.[1];
  if (date && !isRealDate(date)) return notFound();

  const week = pathname.match(/^\/reports\/weekly\/([^/]+)$/)?.[1];
  if (week && !isValidWeek(week)) return notFound();

  const month = pathname.match(/^\/reports\/monthly\/([^/]+)$/)?.[1];
  if (month && !isValidMonth(month)) return notFound();

  return NextResponse.next();
}

export const config = {
  matcher: ["/reports/:path*"],
};
