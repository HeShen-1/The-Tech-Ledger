import Link from "next/link";

const MS_DAY = 86_400_000;
const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** 某个 ISO 周的周一（UTC），与 lib/reports 的周键口径一致 */
function weekStartUtc(week: string): Date {
  const [year, weekNum] = week.split("-W").map(Number);
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const jan4Day = jan4.getUTCDay() || 7;
  const firstMonday = new Date(jan4.getTime() - (jan4Day - 1) * MS_DAY);
  return new Date(firstMonday.getTime() + (weekNum - 1) * 7 * MS_DAY);
}

export function WeekCalendar({ week, dates }: { week: string; dates: string[] }) {
  const start = weekStartUtc(week);
  const days = Array.from({ length: 7 }, (_, index) =>
    new Date(start.getTime() + index * MS_DAY).toISOString().slice(0, 10),
  );
  const withReport = new Set(dates);

  return (
    <div className="grid grid-cols-7 border border-[#111111]">
      {days.map((date, index) => {
        const hasReport = withReport.has(date);
        const dayNumber = Number(date.slice(8, 10));
        const cell = (
          <>
            <span className="block text-center font-mono text-[10px] font-bold uppercase text-[#737373]">
              {DAY_NAMES[index]}
            </span>
            <span
              className={`mt-1 block text-center font-mono text-sm font-bold ${hasReport ? "text-[#111111]" : "text-[#737373]"}`}
            >
              {dayNumber}
            </span>
            {hasReport && <span className="mx-auto mt-1 block h-1.5 w-1.5 bg-[#CC0000]" />}
          </>
        );
        const className = `border-r border-[#E5E5E0] p-3 ${index === 6 ? "border-r-0" : ""}`;
        return hasReport ? (
          <Link
            key={date}
            href={`/reports/${date}`}
            className={`${className} block min-h-[44px] transition-colors hover:bg-[#F5F5F5] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]`}
          >
            {cell}
          </Link>
        ) : (
          <div key={date} className={className}>
            {cell}
          </div>
        );
      })}
    </div>
  );
}
