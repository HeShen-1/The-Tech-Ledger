export interface KvNamespaceLike {
  get<T>(key: string, type: "json"): Promise<T | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

let testNamespace: KvNamespaceLike | null | undefined;

export function setKvNamespaceForTests(ns: KvNamespaceLike | null): void {
  testNamespace = ns;
}

export async function getKvNamespace(): Promise<KvNamespaceLike | null> {
  if (testNamespace !== undefined) return testNamespace;
  try {
    // OpenNext's async lookup starts Wrangler during SSG without a request context.
    if (!(Symbol.for("__cloudflare-context__") in globalThis)) return null;
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const { env } = await getCloudflareContext({ async: true });
    return (env as { LEDGER_KV?: KvNamespaceLike }).LEDGER_KV ?? null;
  } catch {
    return null;
  }
}

export async function kvAvailable(): Promise<boolean> {
  return (await getKvNamespace()) !== null;
}

export async function kvGet<T>(key: string, namespace?: KvNamespaceLike): Promise<T | null> {
  const ns = namespace ?? await getKvNamespace();
  return ns ? ns.get<T>(key, "json") : null;
}

export async function kvSet<T>(
  key: string,
  value: T,
  ttlSeconds?: number,
  namespace?: KvNamespaceLike,
): Promise<void> {
  const ns = namespace ?? await getKvNamespace();
  if (!ns) return;
  const options = ttlSeconds === undefined
    ? undefined
    : { expirationTtl: Math.max(60, Math.ceil(ttlSeconds)) };
  await ns.put(key, JSON.stringify(value), options);
}

export async function kvSetMembers(key: string): Promise<string[]> {
  const values = await kvGet<unknown>(key);
  if (!Array.isArray(values)) return [];
  return [...new Set(values.filter((v): v is string => typeof v === "string"))].sort();
}

// Publish is the single writer. Workers KV has no atomic set operations.
export async function kvSetAdd(key: string, member: string): Promise<string[]> {
  const members = await kvSetMembers(key);
  if (members.includes(member)) return members;
  members.push(member);
  members.sort();
  await kvSet(key, members);
  return members;
}
