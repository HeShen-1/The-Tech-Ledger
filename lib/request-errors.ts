import { AsyncLocalStorage } from "node:async_hooks";
import type { Instrumentation } from "next";

type Header = (name: string) => string | null | undefined;
type Failure = { phase: string; error: string; stack: string[] };
interface State {
  path: string;
  header: Header;
  version?: string;
  status?: number;
  failure?: Failure;
  sent?: boolean;
}

// Wrangler and Next bundle this file separately. Share the storage, never the
// request, so the render hook and Worker boundary can report a failure once.
const key = Symbol.for("ledger.request-errors");
const scope = globalThis as typeof globalThis & { [key]?: AsyncLocalStorage<State> };
const requests = scope[key] ??= new AsyncLocalStorage<State>();

function routeTemplate(path: string) {
  const route = path.split("?", 1)[0];
  if (/^\/(?:en\/)?(?:news|signals|releases|reports|about|api)?$/.test(route) ||
      /^\/(?:en|api\/(?:markets|sources|trending|reports\/(?:snapshot|dates)))$/.test(route)) return route;
  if (/^\/digest\/[^/]+\/[^/]+$/.test(route)) return "/digest/[date]/[n]";
  if (/^\/reports\/weekly\/[^/]+$/.test(route)) return "/reports/weekly/[week]";
  if (/^\/reports\/monthly\/[^/]+$/.test(route)) return "/reports/monthly/[month]";
  if (/^\/reports\/[^/]+$/.test(route)) return "/reports/[date]";
  if (/^\/api\/reports\/[^/]+$/.test(route)) return "/api/reports/[date]";
  return "unknown";
}

function describe(phase: string, error: unknown): Failure {
  const stack: string[] = [];
  let kind = "unknown";
  try {
    if (error instanceof Error) {
      kind = [TypeError, RangeError, SyntaxError, ReferenceError].find(c => error instanceof c)?.name ?? "Error";
      // Only compiled coordinates. Never print messages, function names, paths or URLs.
      for (const line of error.stack?.slice(0, 4096).split("\n").slice(1) ?? []) {
        const frame = /^\s+at [^?\n]*?\b(worker\.js|handler\.mjs|[^/?\s]+\.js):(\d{1,8}:\d{1,8})\)?$/.exec(line);
        if (frame) {
          const file = ["worker.js", "handler.mjs"].includes(frame[1]) ? frame[1] : "chunk.js";
          stack.push(file + ":" + frame[2]);
        }
        if (stack.length === 5) break;
      }
    }
  } catch { /* Untrusted thrown values can have throwing accessors. */ }
  return { phase, error: kind, stack };
}

function emit(state: State) {
  if (state.sent || !state.failure) return;
  state.sent = true;
  try {
    const { header, version, status } = state;
    const rsc = header("rsc") === "1" || header("accept")?.includes("text/x-component");
    const type = rsc ? "rsc" : header("accept")?.includes("text/html") ? "html" : "http";
    const prefetch = header("next-router-prefetch") === "1" || !!header("next-router-segment-prefetch") ||
      header("purpose") === "prefetch" || header("sec-purpose") === "prefetch";
    console.error(JSON.stringify({
      event: "ledger.request_error",
      version: version && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(version) ? version : "unknown",
      id: /^([a-f0-9]{16})(?:-[A-Z]{3})?$/i.exec(header("cf-ray") ?? "")?.[1] ?? crypto.randomUUID(),
      route: routeTemplate(state.path),
      type: type + (prefetch ? "-prefetch" : ""),
      status: status ?? null,
      ...state.failure,
    }));
  } catch { /* A diagnostic must not affect a response or mask the original throw. */ }
}

export const onRequestError: Instrumentation.onRequestError = (error, request, context) => {
  const state = requests.getStore();
  const failure = describe(context.renderSource ?? context.routeType, error);
  if (!state) {
    // Standalone Next has no Worker version or final response status.
    emit({ path: request.path, header: name => request.headers[name]?.toString(), failure });
    return;
  }
  if (!state.failure || state.failure.phase === "server") state.failure = failure;
  if (state.status !== undefined) emit(state); // The stream may already be open.
};

// These handlers turn caught errors into a response before Next can see them.
export function recordRouteError(request: Request, error: unknown) {
  const state = requests.getStore();
  const failure = describe("route", error);
  if (state) state.failure ??= failure;
  else emit({ path: new URL(request.url).pathname, header: name => request.headers.get(name), status: 500, failure });
}

// Next 16 prints render errors before calling onRequestError. Match only its
// digest-bearing Error signatures, without mutating the errors or other logs.
export function installErrorFilter() {
  const original = console.error;
  console.error = (...args: unknown[]) => {
    const error = args.at(-1);
    const nextPrefix = args.length === 2 && typeof args[0] === "string" && args[0].includes("⨯");
    if ((args.length === 1 || nextPrefix) && error instanceof Error && "digest" in error) {
      const state = requests.getStore();
      if (state) {
        state.failure ??= describe("server", error);
        if (state.status !== undefined) emit(state);
      }
      return;
    }
    original(...args);
  };
  return () => { console.error = original; };
}

export function observeRequest(request: Request, version: string | undefined, run: () => Promise<Response>) {
  const state: State = { path: new URL(request.url).pathname, header: name => request.headers.get(name), version };
  return requests.run(state, async () => {
    try {
      const response = await run();
      state.status = response.status;
      if (response.status === 500) state.failure ??= describe("response", undefined);
      return response;
    } catch (error) {
      state.failure ??= describe("worker", error);
      throw error;
    } finally {
      emit(state);
    }
  });
}
