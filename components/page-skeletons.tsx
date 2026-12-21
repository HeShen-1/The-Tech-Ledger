/**
 * Newsprint editorial loading skeletons for every major route.
 *
 * Strictly obeys the design system: 0px border-radius, `#111111` structural
 * borders, `#E5E5E0` ink placeholders, gentle `animate-pulse-soft` (which
 * honors `prefers-reduced-motion` via `app/globals.css`), no gradients or blur.
 */

function Bone({ className }: { className: string }) {
  return <div aria-hidden="true" className={`animate-pulse-soft bg-[#E5E5E0] ${className}`} />;
}

function SkeletonShell({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <main role="status" aria-busy="true" aria-label={label}>
      {children}
      <span className="sr-only">{label}</span>
    </main>
  );
}

/** Front Page (`/` & `/en`): Masthead + Ticker + Lead Story + Secondary Grid + Wire */
export function FrontPageSkeleton() {
  return (
    <SkeletonShell label="Loading front page">
      {/* Masthead */}
      <div className="mx-auto max-w-screen-xl px-4 pb-6 pt-24">
        <div className="flex items-center justify-between border-y border-[#111111] py-2">
          <Bone className="h-3 w-28" />
          <Bone className="h-3 w-44" />
          <Bone className="h-3 w-24" />
        </div>
        <div className="py-8 text-center">
          <Bone className="mx-auto h-14 w-72 sm:h-16 sm:w-[28rem]" />
        </div>
        <div className="flex items-center justify-between border-y-2 border-[#111111] py-2">
          <Bone className="h-3 w-36" />
          <Bone className="h-3 w-28" />
          <Bone className="h-3 w-36" />
        </div>
      </div>

      {/* Market ticker strip */}
      <div className="border-b border-[#111111] bg-[#F5F5F5]">
        <div className="mx-auto flex max-w-screen-xl items-center gap-4 px-4 py-3">
          <Bone className="h-6 w-16 bg-[#111111]/20" />
          <div className="flex flex-1 gap-6 overflow-hidden">
            {Array.from({ length: 6 }).map((_, i) => (
              <Bone key={i} className="h-4 w-32 shrink-0" />
            ))}
          </div>
        </div>
      </div>

      {/* Lead story */}
      <section className="mx-auto max-w-screen-xl px-4 pt-10">
        <div className="mb-4 flex items-baseline justify-between border-b-2 border-[#111111] pb-2">
          <Bone className="h-3 w-24" />
          <Bone className="h-3 w-32" />
        </div>
        <Bone className="h-10 w-4/5 sm:h-12" />
        <Bone className="mt-3 h-10 w-3/5 sm:h-12" />
        <div className="mt-6 grid gap-6 border-t border-[#111111] pt-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-10">
          <div className="space-y-3">
            <Bone className="h-4 w-full" />
            <Bone className="h-4 w-11/12" />
            <Bone className="h-4 w-4/5" />
          </div>
          <div className="space-y-3 border-t border-[#E5E5E0] pt-4 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
            <Bone className="h-3 w-16" />
            <Bone className="h-3 w-28" />
            <Bone className="h-4 w-40" />
            <Bone className="mt-4 h-11 w-32 bg-[#111111]/20" />
          </div>
        </div>
      </section>

      {/* Secondary 2x2 grid */}
      <section className="mx-auto max-w-screen-xl px-4 pt-14">
        <div className="mb-4 flex items-baseline justify-between border-b-2 border-[#111111] pb-2">
          <Bone className="h-3 w-28" />
          <Bone className="h-3 w-24" />
        </div>
        <div className="grid border-l border-t border-[#111111] sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="space-y-3 border-b border-r border-[#111111] p-5">
              <div className="flex justify-between">
                <Bone className="h-3 w-8" />
                <Bone className="h-3 w-20" />
              </div>
              <Bone className="h-6 w-5/6" />
              <Bone className="h-4 w-full" />
              <Bone className="h-4 w-3/4" />
              <Bone className="h-3 w-36 pt-2" />
            </div>
          ))}
        </div>
      </section>

      {/* Wire rail */}
      <section className="mx-auto max-w-screen-xl px-4 py-14">
        <div className="mb-4 flex items-baseline justify-between border-b-2 border-[#111111] pb-2">
          <Bone className="h-3 w-24" />
          <Bone className="h-3 w-28" />
        </div>
        <div className="space-y-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-baseline gap-4 border-b border-[#E5E5E0] pb-4">
              <Bone className="h-6 w-7 shrink-0" />
              <div className="flex-1 space-y-2">
                <Bone className="h-5 w-2/3" />
                <Bone className="h-3 w-1/3" />
              </div>
            </div>
          ))}
        </div>
      </section>
    </SkeletonShell>
  );
}

/** News Archive (`/news` & `/en/news`) */
export function NewsPageSkeleton() {
  return (
    <SkeletonShell label="Loading news archive">
      <div className="mx-auto max-w-screen-xl px-4 py-28">
        <Bone className="mb-4 h-3 w-24" />
        <Bone className="mb-4 h-12 w-72 sm:w-96" />
        <Bone className="mb-10 h-4 w-full max-w-xl" />

        {/* Archive Desk filter bar */}
        <div className="mb-10 border border-[#111111] p-5">
          <div className="mb-4 flex justify-between border-b border-[#E5E5E0] pb-3">
            <Bone className="h-3 w-28" />
            <Bone className="h-3 w-24" />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Bone className="h-11 w-full" />
            <Bone className="h-11 w-full" />
            <Bone className="h-11 w-full" />
          </div>
        </div>

        {/* Issue list */}
        <div className="mb-4 flex justify-between border-b-2 border-[#111111] pb-2">
          <Bone className="h-4 w-36" />
          <Bone className="h-4 w-24" />
        </div>
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex gap-4 border-b border-[#E5E5E0] py-6">
            <Bone className="h-8 w-8 shrink-0" />
            <div className="flex-1 space-y-2.5">
              <Bone className="h-6 w-3/4" />
              <Bone className="h-4 w-full" />
              <Bone className="h-4 w-5/6" />
              <Bone className="h-3 w-48" />
            </div>
          </div>
        ))}
      </div>
    </SkeletonShell>
  );
}

/** Single Digest Item (`/digest/[date]/[n]`) */
export function DigestItemSkeleton() {
  return (
    <SkeletonShell label="Loading digest item">
      <div className="mx-auto max-w-screen-md px-4 py-28">
        <Bone className="mb-6 h-3 w-48" />
        <Bone className="mb-3 h-10 w-full sm:h-12" />
        <Bone className="mb-6 h-10 w-3/4 sm:h-12" />
        <div className="mb-8 flex gap-3 border-y border-[#111111] py-3">
          <Bone className="h-3 w-24" />
          <Bone className="h-3 w-32" />
          <Bone className="h-3 w-20" />
        </div>
        <div className="space-y-4">
          <Bone className="h-4 w-full" />
          <Bone className="h-4 w-11/12" />
          <Bone className="h-4 w-full" />
          <Bone className="h-4 w-4/5" />
          <Bone className="h-4 w-2/3" />
        </div>
        <div className="mt-12 flex justify-between border-t-2 border-[#111111] pt-6">
          <Bone className="h-11 w-36" />
          <Bone className="h-11 w-36" />
        </div>
      </div>
    </SkeletonShell>
  );
}

/** Signals & Markets (`/signals` & `/en/signals`) */
export function SignalsPageSkeleton() {
  return (
    <SkeletonShell label="Loading signals">
      <div className="mx-auto max-w-screen-xl px-4 py-28">
        <Bone className="mb-4 h-3 w-24" />
        <Bone className="mb-4 h-12 w-56" />
        <Bone className="mb-6 h-4 w-full max-w-2xl" />
        <div className="mb-10 border-y border-[#111111] py-2.5">
          <Bone className="h-3 w-72" />
        </div>

        {/* Source health strip */}
        <div className="mb-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="space-y-2 border border-[#111111] p-4">
              <Bone className="h-3 w-28" />
              <Bone className="h-5 w-20" />
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="mb-8 flex flex-wrap gap-2 border-b-2 border-[#111111] pb-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Bone key={i} className="h-11 w-24" />
          ))}
        </div>

        {/* Ranked rows */}
        {Array.from({ length: 7 }).map((_, i) => (
          <div key={i} className="flex gap-4 border-b border-[#E5E5E0] py-4">
            <Bone className="h-6 w-7 shrink-0" />
            <div className="flex-1 space-y-2">
              <Bone className="h-5 w-3/5" />
              <Bone className="h-3 w-1/3" />
              <Bone className="h-4 w-4/5" />
            </div>
          </div>
        ))}
      </div>
    </SkeletonShell>
  );
}

/** Model Releases (`/releases` & `/en/releases`) */
export function ReleasesPageSkeleton() {
  return (
    <SkeletonShell label="Loading model releases">
      <div className="mx-auto max-w-screen-xl px-4 py-28">
        <Bone className="mb-4 h-3 w-28" />
        <Bone className="mb-4 h-12 w-60" />
        <Bone className="mb-6 h-4 w-full max-w-2xl" />
        <div className="mb-10 border-y border-[#111111] py-2.5">
          <Bone className="h-3 w-80" />
        </div>

        {/* Lab icon rail */}
        <div className="mb-8">
          <div className="mb-3 flex justify-between border-b border-[#111111] pb-2">
            <Bone className="h-3 w-24" />
            <Bone className="h-3 w-16" />
          </div>
          <div className="flex items-center gap-3 border border-[#111111] p-3">
            <Bone className="h-11 w-24 shrink-0 bg-[#111111]/20" />
            <div className="flex flex-1 gap-3 overflow-hidden">
              {Array.from({ length: 10 }).map((_, i) => (
                <Bone key={i} className="h-11 w-14 shrink-0" />
              ))}
            </div>
          </div>
        </div>

        {/* Year jump bar */}
        <div className="mb-10 flex gap-4 border-y border-[#111111] py-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Bone key={i} className="h-4 w-12" />
          ))}
        </div>

        {/* Two-sided timeline (date/lab on left, model cards centered in column) */}
        <div className="min-[1600px]:-ml-[10.75rem]">
          <div className="mb-2 grid grid-cols-[1.75rem_minmax(0,1fr)] items-end sm:grid-cols-[9.75rem_2rem_minmax(0,1fr)]">
            <div className="hidden justify-end pb-3 pr-4 sm:flex">
              <Bone className="h-3 w-12" />
            </div>
            <div className="flex justify-center pb-3">
              <div className="h-4 w-4 bg-[#111111]/30" />
            </div>
            <div className="border-b-2 border-[#111111] pb-2 pl-4">
              <Bone className="h-10 w-28" />
            </div>
          </div>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="grid grid-cols-[1.75rem_minmax(0,1fr)] sm:grid-cols-[9.75rem_2rem_minmax(0,1fr)]">
              <div className="hidden flex-col items-end gap-2 pr-4 pt-8 sm:flex">
                <Bone className="h-3 w-20" />
                <Bone className="h-3 w-24" />
              </div>
              <div className="flex flex-col items-center">
                <div className="h-9 w-[2px] bg-[#E5E5E0]" />
                <div className="h-2.5 w-2.5 border-2 border-[#111111]/30 bg-[#F9F9F7]" />
                <div className="w-[2px] flex-1 bg-[#E5E5E0]" />
              </div>
              <div className="space-y-2 border-b border-[#E5E5E0] py-5 pl-4">
                <Bone className="h-6 w-56" />
                <Bone className="h-4 w-11/12" />
                <Bone className="h-3 w-40" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </SkeletonShell>
  );
}

/** Reports Index (`/reports` & `/en/reports`) */
export function ReportsPageSkeleton() {
  return (
    <SkeletonShell label="Loading reports">
      <div className="mx-auto max-w-screen-xl px-4 py-28">
        <Bone className="mb-4 h-3 w-20" />
        <Bone className="mb-4 h-12 w-52" />
        <Bone className="mb-12 h-4 w-full max-w-xl" />

        {/* Quick cards */}
        <div className="mb-12 grid gap-4 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="space-y-3 border border-[#111111] p-5">
              <Bone className="h-6 w-6" />
              <Bone className="h-5 w-32" />
              <Bone className="h-3 w-24" />
            </div>
          ))}
        </div>

        {/* Calendar */}
        <div className="mb-4 flex items-center justify-between">
          <Bone className="h-8 w-40" />
          <div className="flex gap-2">
            <Bone className="h-11 w-11" />
            <Bone className="h-11 w-11" />
          </div>
        </div>
        <div className="grid grid-cols-7 border border-[#111111]">
          {Array.from({ length: 35 }).map((_, i) => (
            <div key={i} className="flex min-h-[44px] items-center justify-center border-b border-r border-[#E5E5E0] p-2">
              <Bone className="h-4 w-6" />
            </div>
          ))}
        </div>

        {/* Live report section */}
        <div className="mt-16 space-y-4 border-t-4 border-[#111111] pt-10">
          <Bone className="h-3 w-48" />
          <Bone className="h-4 w-full" />
          <Bone className="h-4 w-11/12" />
          <Bone className="h-4 w-5/6" />
        </div>
      </div>
    </SkeletonShell>
  );
}

/** Daily / Weekly / Monthly Report Detail (`/reports/[date]` etc.) */
export function ReportDetailSkeleton() {
  return (
    <SkeletonShell label="Loading report">
      <div className="mx-auto max-w-screen-xl px-4 py-28">
        <Bone className="mb-4 h-3 w-36" />
        <Bone className="mb-3 h-12 w-80 sm:w-[28rem]" />
        <Bone className="mb-10 h-3 w-56" />

        <div className="space-y-4">
          <Bone className="h-4 w-full" />
          <Bone className="h-4 w-11/12" />
          <Bone className="h-4 w-full" />
          <Bone className="h-4 w-4/5" />
        </div>

        <div className="mt-14 border-t-2 border-[#111111] pt-6">
          <Bone className="mb-4 h-7 w-36" />
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex gap-3 border-b border-[#E5E5E0] py-3">
              <Bone className="h-5 w-7 shrink-0" />
              <Bone className="h-5 w-3/4" />
            </div>
          ))}
        </div>
      </div>
    </SkeletonShell>
  );
}

/** Prose pages (`/about`, `/api` + `/en` counterparts) */
export function ProsePageSkeleton() {
  return (
    <SkeletonShell label="Loading page">
      <div className="mx-auto max-w-screen-xl px-4 py-28">
        <Bone className="mb-4 h-3 w-24" />
        <Bone className="mb-4 h-12 w-64" />
        <Bone className="mb-12 h-4 w-full max-w-2xl" />
        <div className="space-y-8 border-t-2 border-[#111111] pt-8">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="space-y-3">
              <Bone className="h-6 w-48" />
              <Bone className="h-4 w-full" />
              <Bone className="h-4 w-11/12" />
              <Bone className="h-4 w-3/4" />
            </div>
          ))}
        </div>
      </div>
    </SkeletonShell>
  );
}
