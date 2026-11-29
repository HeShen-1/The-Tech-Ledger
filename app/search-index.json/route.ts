import { buildSearchIndex } from "@/lib/search";

// 索引在构建时从 content/digest 与 content/releases 生成，随部署冻结；没有运行时依赖。
export const runtime = "nodejs";
export const dynamic = "force-static";

export function GET() {
  return new Response(JSON.stringify(buildSearchIndex()), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      // 构建期产物：内容与本次部署绑定，可以放心长缓存
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
