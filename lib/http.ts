/**
 * One HTTP budget for every upstream. The Wire and the Markets feed used to
 * carry their own User-Agent, timeout and AbortController, so changing one
 * limit silently applied to only one feed.
 */

/** Vercel 函数默认 10s；三个来源并行跑，留出解析与排版的余量。 */
const REQUEST_TIMEOUT_MS = 7000;

const USER_AGENT = "The-Tech-Ledger/1.0 (+https://news.riverkits.com)";

/**
 * Fetch and read the body under one timeout. The timer must cover the body
 * read, not just the headers: a stalled body used to hang the in-flight gate.
 * Never let the Data Cache keep a stale upstream response, and throw on a
 * non-2xx status so every caller fails the same way.
 */
async function request<T>(
  url: string,
  headers: Record<string, string>,
  read: (res: Response) => Promise<T>,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, ...headers },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error(`${new URL(url).hostname} 返回 HTTP ${res.status}`);
    }
    return await read(res);
  } finally {
    clearTimeout(timer);
  }
}

/** Fetch an HTML/XML/JSON body as text; parsing stays with the caller. */
export function fetchText(url: string, accept: string): Promise<string> {
  return request(url, { Accept: accept }, (res) => res.text());
}

/** Fetch and parse a JSON body. */
export function fetchJson(url: string, referer: string): Promise<unknown> {
  return request(
    url,
    { Accept: "application/json", Referer: referer },
    (res) => res.json() as Promise<unknown>,
  );
}

/** Fetch a GBK-encoded text body (e.g. Tencent Finance public quote feed). */
export function fetchGbkText(url: string, referer: string): Promise<string> {
  return request(
    url,
    { Accept: "text/plain, */*", Referer: referer },
    async (res) => new TextDecoder("gbk").decode(await res.arrayBuffer()),
  );
}
