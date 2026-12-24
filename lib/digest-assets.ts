interface Assets {
  fetch(url: string): Promise<Response>;
}

interface DigestConfig {
  prefix: string;
  headers: Record<string, string>;
}

// The same public URL also carries App Router navigations. A public HTML alias
// would bypass the Worker and return a document to a Flight request.
export async function digestResponse(request: Request, assets: Assets, config: DigestConfig) {
  const url = new URL(request.url);
  if (url.pathname.startsWith("/_ledger/")) return new Response(null, { status: 404 });
  if (!/^\/digest\/\d{4}-\d{2}-\d{2}\/[1-9]\d*$/.test(url.pathname)) return;
  if (request.method !== "GET" && request.method !== "HEAD") return;

  const { headers } = request;
  const accept = headers.get("accept") ?? "*/*";
  if (url.searchParams.has("_rsc") || url.searchParams.has("dpl") ||
      accept.includes("text/x-component") || !(accept.includes("text/html") || accept.includes("*/*")) ||
      ["rsc", "next-router-state-tree", "next-router-prefetch", "next-router-segment-prefetch",
        "next-action", "x-nextjs-data", "x-prerender-revalidate", "x-deployment-id"].some(name => headers.has(name))) return;

  // Digest Items are Chinese-only. No user headers, cookies or queries go to
  // ASSETS. The binding and path both belong to the current build.
  const asset = await assets.fetch(url.origin + config.prefix + url.pathname + ".html");
  if (asset.status !== 200 || !asset.headers.get("content-type")?.startsWith("text/html")) {
    await asset.body?.cancel();
    return; // Next owns unknown paths and its styled 404.
  }
  if (request.method === "HEAD") await asset.body?.cancel();
  return new Response(request.method === "HEAD" ? null : asset.body, {
    headers: {
      ...config.headers,
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Vary": "RSC, Next-Router-State-Tree, Next-Router-Prefetch, Next-Router-Segment-Prefetch, Accept",
      "X-Ledger-Delivery": "digest-asset",
    },
  });
}
