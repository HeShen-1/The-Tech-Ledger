"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Locale } from "@/lib/i18n";
import { getPageCopy } from "@/lib/page-copy";

interface CalendarProps {
  year: number;
  month: number; // 0-indexed
  dates: string[];
  today: string; // UTC YYYY-MM-DD
  selectedDate?: string;
  locale?: Locale;
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

export function ReportCalendar(props: CalendarProps) {
  return <CalendarView key={`${props.year}-${props.month}`} {...props} />;
}

function CalendarView({
  year,
  month,
  dates,
  today,
  selectedDate,
  locale = "zh",
}: CalendarProps) {
  const copy = getPageCopy(locale).reports;
  const [view, setView] = useState({ year, month });

  const maxYM = /^\d{4}-\d{2}-\d{2}$/.test(today)
    ? Number(today.slice(0, 4)) * 12 + (Number(today.slice(5, 7)) - 1)
    : year * 12 + month;

  const earliestDate =
    dates.length > 0
      ? dates.reduce((min, d) => (d < min ? d : min), dates[0])
      : null;

  const minYM = earliestDate
    ? Math.min(
        year * 12 + month,
        Number(earliestDate.slice(0, 4)) * 12 + (Number(earliestDate.slice(5, 7)) - 1),
      )
    : maxYM;

  const currentYM = view.year * 12 + view.month;
  const canPrev = currentYM > minYM;
  const canNext = currentYM < maxYM;

  const goPrev = () => {
    if (!canPrev) return;
    const nextYM = currentYM - 1;
    setView({ year: Math.floor(nextYM / 12), month: nextYM % 12 });
  };

  const goNext = () => {
    if (!canNext) return;
    const nextYM = currentYM + 1;
    setView({ year: Math.floor(nextYM / 12), month: nextYM % 12 });
  };

  const daysInMonth = new Date(Date.UTC(view.year, view.month + 1, 0)).getUTCDate();
  const startDow = new Date(Date.UTC(view.year, view.month, 1)).getUTCDay();
  const dateSet = new Set(dates);

  const days: (number | null)[] = [];
  for (let i = 0; i < startDow; i++) days.push(null);
  for (let d = 1; d <= daysInMonth; d++) days.push(d);

  const heading =
    locale === "zh"
      ? `${view.year}年${view.month + 1}月`
      : `${MONTHS[view.month]} ${view.year}`;

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 aria-live="polite" className="font-serif text-2xl font-black text-[#111111]">{heading}</h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={goPrev}
            disabled={!canPrev}
            aria-label={copy.calendarPrevAria}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center border border-[#111111] bg-[#F9F9F7] text-[#111111] transition-colors duration-200 hover:bg-[#111111] hover:text-[#F9F9F7] enabled:active:bg-[#111111] enabled:active:text-[#F9F9F7] disabled:cursor-not-allowed disabled:border-[#E5E5E0] disabled:text-[#A3A3A3] disabled:hover:bg-[#F9F9F7] disabled:hover:text-[#A3A3A3] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#111111]"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={goNext}
            disabled={!canNext}
            aria-label={copy.calendarNextAria}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center border border-[#111111] bg-[#F9F9F7] text-[#111111] transition-colors duration-200 hover:bg-[#111111] hover:text-[#F9F9F7] enabled:active:bg-[#111111] enabled:active:text-[#F9F9F7] disabled:cursor-not-allowed disabled:border-[#E5E5E0] disabled:text-[#A3A3A3] disabled:hover:bg-[#F9F9F7] disabled:hover:text-[#A3A3A3] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#111111]"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 border border-[#111111]">
        {WEEKDAYS.map((d, index) => (
          <div
            key={d}
            className={`border-b border-r border-[#E5E5E0] bg-[#F5F5F5] p-2 text-center font-mono text-[10px] font-bold uppercase text-[#737373] ${index === 6 ? "border-r-0" : ""}`}
          >
            {d}
          </div>
        ))}
        {days.map((d, i) => {
          const rightEdge = i % 7 === 6 ? "border-r-0" : "";
          if (d === null) {
            return (
              <div
                key={`e${i}`}
                className={`min-h-[44px] border-b border-r border-[#E5E5E0] p-1 ${rightEdge}`}
              />
            );
          }
          const dateStr = `${view.year}-${String(view.month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
          const isSelected = dateStr === selectedDate;
          const hasReport = isSelected || dateSet.has(dateStr);
          const isToday = dateStr === today;
          return (
            <div
              key={dateStr}
              className={`border-b border-r border-[#E5E5E0] ${rightEdge} ${isToday ? "outline outline-2 outline-offset-[-2px] outline-[#CC0000]" : ""}`}
            >
              {hasReport ? (
                <Link
                  href={`/reports/${dateStr}`}
                  aria-current={isSelected ? "date" : undefined}
                  className={`flex min-h-[44px] w-full flex-col items-center justify-center p-1 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111] ${
                    isSelected ? "bg-[#111111] text-[#F9F9F7]" : "text-[#111111] hover:bg-[#F5F5F5]"
                  }`}
                >
                  <span className={`font-mono text-sm font-bold ${isToday && !isSelected ? "text-[#CC0000]" : ""}`}>{d}</span>
                  <span className={`mt-0.5 h-1.5 w-1.5 ${isSelected ? "bg-[#F9F9F7]" : "bg-[#CC0000]"}`} />
                </Link>
              ) : (
                <div className="flex min-h-[44px] w-full flex-col items-center justify-center p-1" aria-disabled="true">
                  <span className={`font-mono text-sm font-bold ${isToday ? "text-[#CC0000]" : "text-[#737373]"}`}>
                    {d}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
