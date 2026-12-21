import type { Locale } from "@/lib/i18n";
import type { TrendingResponse, SourcesResponse } from "@/lib/types";

function topBySource(signals: TrendingResponse["signals"], source: string, n: number) {
  return signals.filter((s) => s.source === source).slice(0, n);
}

function topCategories(signals: TrendingResponse["signals"], n: number): string[] {
  const counts: Record<string, number> = {};
  for (const s of signals) {
    counts[s.category] = (counts[s.category] || 0) + 1;
  }
  return Object.entries(counts)
    .sort(([, a], [, b]) => b - a)
    .slice(0, n)
    .map(([cat]) => cat);
}

function plural(n: number, word: string, pluralForm?: string): string {
  if (n === 1) return `${n} ${word}`;
  if (pluralForm) return `${n} ${pluralForm}`;
  if (
    word.endsWith("y") &&
    !word.endsWith("ay") &&
    !word.endsWith("ey") &&
    !word.endsWith("oy") &&
    !word.endsWith("uy")
  ) {
    return `${n} ${word.slice(0, -1)}ies`;
  }
  return `${n} ${word}s`;
}

/**
 * Editorial scaffolding for the live report panel on `/reports` (and `/en/reports`),
 * and the structured signal overview fallback on `/reports/[date]` when a snapshot
 * has been captured before the day's digest editorial is published.
 */
export function AiReport({
  trending,
  sources,
  locale = "zh",
}: {
  trending: TrendingResponse;
  sources?: SourcesResponse;
  locale?: Locale;
}) {
  const { signals } = trending;
  const isZh = locale === "zh";

  if (signals.length === 0) {
    return (
      <p className="font-body text-base italic leading-relaxed text-[#737373]">
        {isZh
          ? "今日暂未捕获到科技信号，报社暂歇。"
          : "No signals detected today. The presses are quiet."}
      </p>
    );
  }

  const ghTop = topBySource(signals, "github", 3);
  const arxivTop = topBySource(signals, "arxiv", 2);
  const hfTop = topBySource(signals, "huggingface", 2);
  const cats = topCategories(signals, 4);

  const sourceList = sources?.sources ?? [];
  const ghSource = sourceList.find((s) => s.name === "GitHub Trending");
  const arxivSource = sourceList.find((s) => s.name === "arXiv");
  const hfSource = sourceList.find((s) => s.name === "Hugging Face");

  const ghCount =
    ghSource && ghSource.count > 0
      ? ghSource.count
      : signals.filter((s) => s.source === "github").length;
  const arxivCount =
    arxivSource && arxivSource.count > 0
      ? arxivSource.count
      : signals.filter((s) => s.source === "arxiv").length;
  const hfCount =
    hfSource && hfSource.count > 0
      ? hfSource.count
      : signals.filter((s) => s.source === "huggingface").length;

  const totalSources =
    sourceList.filter((s) => s.count > 0).length ||
    new Set(signals.map((s) => s.source)).size;

  const ghLanguages = Array.from(
    new Set(
      signals
        .filter((s) => s.source === "github")
        .slice(0, 5)
        .map((s) => s.category)
        .filter((c) => c !== "Unknown"),
    ),
  ).slice(0, 5);

  if (isZh) {
    return (
      <div className="space-y-6 font-body text-base leading-relaxed text-[#525252]">
        <p>
          本期实时追踪来自{" "}
          <strong className="font-bold text-[#111111]">{totalSources} 个来源</strong>的{" "}
          <strong className="font-bold text-[#111111]">{signals.length} 条科技信号</strong>。
          {ghTop.length > 0 && (
            <>
              GitHub Trending 榜首为{" "}
              <strong className="font-bold text-[#111111]">{ghTop[0].title}</strong>（
              <strong className="font-bold text-[#111111]">{ghTop[0].scoreLabel}</strong>）
            </>
          )}
          {hfTop[0] && (
            <>
              {ghTop.length > 0 ? "；" : ""}Hugging Face 热门榜由{" "}
              <strong className="font-bold text-[#111111]">{hfTop[0].title}</strong>{" "}
              领跑（{hfTop[0].scoreLabel}）
            </>
          )}
          。
        </p>

        {ghTop.length > 0 && (
          <p>
            <strong className="font-bold text-[#111111]">GitHub Trending</strong> 共收录{" "}
            {ghCount} 个热门开源项目
            {ghLanguages.length > 0 && <>，覆盖 {ghLanguages.join("、")} 等技术栈</>}。
            {ghSource &&
              (ghSource.status === "ok"
                ? `该来源本次响应耗时 ${ghSource.latency}ms。`
                : "该来源本次响应出现延迟。")}
          </p>
        )}

        {arxivTop.length > 0 && (
          <p>
            <strong className="font-bold text-[#111111]">学术前沿（arXiv）</strong> 共捕获{" "}
            {arxivCount} 篇最新论文
            {arxivTop[0] && (
              <>
                ，重点包括{" "}
                <strong className="font-bold text-[#111111]">{arxivTop[0].title}</strong>
              </>
            )}
            {arxivTop[1] && (
              <>
                {" "}与{" "}
                <strong className="font-bold text-[#111111]">{arxivTop[1].title}</strong>
              </>
            )}
            。
            {arxivTop[0]?.summary && (
              <>
                {" "}
                {arxivTop[0].summary.slice(0, 200)}
                {arxivTop[0].summary.length > 200 ? "..." : ""}
              </>
            )}
          </p>
        )}

        {hfTop.length > 0 && (
          <p>
            <strong className="font-bold text-[#111111]">Hugging Face 热门模型</strong>{" "}
            共有 {hfCount} 个模型上榜
            {hfTop[0] && (
              <>
                ，由{" "}
                <strong className="font-bold text-[#111111]">{hfTop[0].title}</strong>
              </>
            )}
            {hfTop[1] && (
              <>
                {" "}和{" "}
                <strong className="font-bold text-[#111111]">{hfTop[1].title}</strong>
              </>
            )}{" "}
            领衔。
          </p>
        )}

        {cats.length > 0 && (
          <p>
            <strong className="font-bold text-[#111111]">今日高频方向</strong>：
            {cats.join("、")}。
          </p>
        )}

        {sourceList.length > 0 && (
          <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#737373]">
            来源状态：
            {sourceList
              .map((s) => `${s.name} (${s.status === "ok" ? "✓" : "✗"} ${s.latency}ms)`)
              .join(" · ")}
            {" · "}缓存：{trending.cached ? "命中" : "实时"}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6 font-body text-base leading-relaxed text-[#525252]">
      {/* Lead paragraph */}
      <p>
        <span className="float-left mr-3 font-serif text-7xl font-black leading-[0.7] text-[#111111]">
          T
        </span>
        oday&apos;s edition tracks{" "}
        <strong className="font-bold text-[#111111]">
          {plural(signals.length, "unique signal")}
        </strong>{" "}
        across{" "}
        <strong className="font-bold text-[#111111]">{plural(totalSources, "source")}</strong>.
        {ghTop.length > 0 && (
          <>
            {" "}
            The lead story comes from GitHub Trending, where{" "}
            <strong className="font-bold text-[#111111]">{ghTop[0].title}</strong> earned{" "}
            <strong className="font-bold text-[#111111]">{ghTop[0].scoreLabel}</strong>
          </>
        )}
        {hfTop[0] && (
          <>
            , while Hugging Face&apos;s trending list is led by{" "}
            <strong className="font-bold text-[#111111]">{hfTop[0].title}</strong> (
            {hfTop[0].scoreLabel})
          </>
        )}
        .
      </p>

      {/* Source breakdown */}
      {ghTop.length > 0 && (
        <p>
          <strong className="font-bold text-[#111111]">GitHub Trending</strong> contributed{" "}
          {plural(ghCount, "repository")}
          {ghLanguages.length > 0 && <>, spanning languages including {ghLanguages.join(", ")}</>}.
          {ghSource &&
            (ghSource.status === "ok"
              ? ` The source responded in ${ghSource.latency}ms.`
              : " The source experienced delays today.")}
        </p>
      )}

      {arxivTop.length > 0 && (
        <p>
          <strong className="font-bold text-[#111111]">Research &amp; Papers</strong> from arXiv
          brought {plural(arxivCount, "paper")} to our attention
          {arxivTop[0] && (
            <>
              , including <strong className="font-bold text-[#111111]">{arxivTop[0].title}</strong>
            </>
          )}
          {arxivTop[1] && (
            <>
              {" "}
              and <strong className="font-bold text-[#111111]">{arxivTop[1].title}</strong>
            </>
          )}
          {arxivTop[0]?.summary && (
            <>
              . {arxivTop[0].summary.slice(0, 200)}
              {arxivTop[0].summary.length > 200 ? "..." : ""}
            </>
          )}
        </p>
      )}

      {hfTop.length > 0 && (
        <p>
          <strong className="font-bold text-[#111111]">Hugging Face Trending</strong> put{" "}
          {plural(hfCount, "model")} on the board
          {hfTop[0] && (
            <>
              , led by <strong className="font-bold text-[#111111]">{hfTop[0].title}</strong>
            </>
          )}
          {hfTop[1] && (
            <>
              {" "}
              and <strong className="font-bold text-[#111111]">{hfTop[1].title}</strong>
            </>
          )}
          .
        </p>
      )}

      {/* Category roundup */}
      {cats.length > 0 && (
        <p>
          <strong className="font-bold text-[#111111]">Dominant Categories</strong> today:{" "}
          {cats.join(", ")}.
        </p>
      )}

      {/* Source health footer */}
      {sourceList.length > 0 && (
        <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#737373]">
          Source status:{" "}
          {sourceList
            .map((s) => `${s.name} (${s.status === "ok" ? "✓" : "✗"} ${s.latency}ms)`)
            .join(" · ")}
          {" · "}Cache: {trending.cached ? "hit" : "fresh"}
        </p>
      )}
    </div>
  );
}
