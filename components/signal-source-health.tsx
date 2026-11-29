import type { SourceRun } from "@/lib/types";

type HealthStatus = SourceRun["status"] | "unknown";

export interface SignalSourceHealthCopy {
  heading: string;
  healthy: string;
  unhealthy: string;
  statusLabels: Record<HealthStatus, string>;
  namesLabel: string;
}

const STATUS_COLOR: Record<HealthStatus, string> = {
  ok: "#22C55E",
  timeout: "#F59E0B",
  error: "#EF4444",
  skipped: "#A3A3A3",
  unknown: "#A3A3A3",
};

/**
 * Per-Source health for the Signals page: status, latency and the number of
 * items the Source returned. A failed Source is visible as a failure instead of
 * silently shrinking the list. The market feed gets a fourth card.
 */
export function SignalSourceHealth({
  sources,
  feed,
  copy,
}: {
  sources: { name: string; status: HealthStatus; latency: number; count: number }[];
  feed: { healthy: boolean; count: number };
  copy: SignalSourceHealthCopy;
}) {
  return (
    <div className="grid gap-0 border-l border-t border-[#111111] sm:grid-cols-2 lg:grid-cols-4">
      {sources.map((source) => (
        <div key={source.name} className="border-b border-r border-[#111111] p-4">
          <p className="font-serif text-sm font-bold text-[#111111]">{source.name}</p>
          <p className="mt-2 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#525252]">
            <span
              className="inline-block h-2 w-2 shrink-0"
              style={{ backgroundColor: STATUS_COLOR[source.status] }}
              aria-hidden="true"
            />
            {copy.statusLabels[source.status]}
          </p>
          <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#737373]">
            {source.count} · {source.latency}ms
          </p>
        </div>
      ))}

      <div className="border-b border-r border-[#111111] p-4">
        <p className="font-serif text-sm font-bold text-[#111111]">{copy.heading}</p>
        <p className="mt-2 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#525252]">
          <span
            className="inline-block h-2 w-2 shrink-0"
            style={{ backgroundColor: feed.healthy ? STATUS_COLOR.ok : STATUS_COLOR.error }}
            aria-hidden="true"
          />
          {feed.healthy ? copy.healthy : copy.unhealthy}
        </p>
        <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#737373]">
          {feed.healthy ? `${feed.count} ${copy.namesLabel}` : "—"}
        </p>
      </div>
    </div>
  );
}
