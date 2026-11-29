import { Nav } from "@/components/nav";
import { Hero } from "@/components/hero";
import { Ticker } from "@/components/ticker";
import { SignalList } from "@/components/signal-list";
import { Footer } from "@/components/footer";
import { getTrending } from "@/lib/aggregator";
import { getSourceStatuses } from "@/lib/sources";

// 每日刊发模型：页面按小时重新验证，真相仍由 rankScore 与缓存层决定；
// 真正的「新一期」由 digest 合并触发的部署带来。
export const revalidate = 3600;

export default async function HomePage() {
  const [trending, sources] = await Promise.all([
    getTrending(),
    getSourceStatuses(),
  ]);

  return (
    <>
      <Nav />
      <main>
        <Hero signalCount={trending.total} />
        <Ticker signals={trending.signals} />
        <SignalList signals={trending.signals} sources={sources} />
      </main>
      <Footer />
    </>
  );
}
