"use client";

import { useEffect, useSyncExternalStore } from "react";
import {
  getMarketSessions,
  marketsPollIntervalMs,
  type MarketSessionStatus,
} from "@/lib/markets/session";
import type { MarketsResponse } from "@/lib/types";

type VoidListener = () => void;

const marketListeners = new Set<VoidListener>();
let latestData: MarketsResponse | null = null;
let inFlight: Promise<void> | null = null;
let pollTimer: ReturnType<typeof setTimeout> | null = null;
let visibilityBound = false;

const clockListeners = new Set<VoidListener>();
let clockTimer: ReturnType<typeof setInterval> | null = null;
let currentSessions: MarketSessionStatus | null = null;

function hasMarketRows(data: MarketsResponse | null | undefined): data is MarketsResponse {
  if (!data) return false;
  return (
    (Array.isArray(data.indices) && data.indices.length > 0) ||
    (Array.isArray(data.techStocks) && data.techStocks.length > 0) ||
    (Array.isArray(data.hot) && data.hot.length > 0)
  );
}

function notifyMarkets() {
  for (const listener of marketListeners) listener();
}

function notifyClock() {
  for (const listener of clockListeners) listener();
}

async function fetchLatestMarkets(): Promise<void> {
  if (inFlight) return inFlight;
  inFlight = (async () => {
    try {
      const res = await fetch("/api/markets", { cache: "no-store" });
      if (!res.ok) return;
      const payload = (await res.json()) as MarketsResponse;
      if (hasMarketRows(payload)) {
        latestData = payload;
        notifyMarkets();
      }
    } catch {
      // Silent degradation: keep the existing server or last-good quotes on screen.
    } finally {
      inFlight = null;
    }
  })();
  return inFlight;
}

function scheduleNextPoll() {
  if (pollTimer !== null) {
    clearTimeout(pollTimer);
    pollTimer = null;
  }
  if (marketListeners.size === 0 || typeof document === "undefined" || document.hidden) return;
  const delay = marketsPollIntervalMs();
  pollTimer = setTimeout(async () => {
    pollTimer = null;
    if (marketListeners.size === 0 || document.hidden) return;
    await fetchLatestMarkets();
    scheduleNextPoll();
  }, delay);
}

function handleVisibilityChange() {
  if (typeof document === "undefined") return;
  if (document.hidden) {
    if (pollTimer !== null) {
      clearTimeout(pollTimer);
      pollTimer = null;
    }
    return;
  }
  const ageMs = latestData ? Date.now() - Date.parse(latestData.updatedAt) : Infinity;
  if (!Number.isFinite(ageMs) || ageMs >= 60_000) {
    void fetchLatestMarkets().then(scheduleNextPoll);
  } else {
    scheduleNextPoll();
  }
}

function subscribeMarkets(listener: VoidListener): () => void {
  marketListeners.add(listener);
  if (!visibilityBound && typeof document !== "undefined") {
    document.addEventListener("visibilitychange", handleVisibilityChange);
    visibilityBound = true;
  }
  scheduleNextPoll();

  return () => {
    marketListeners.delete(listener);
    if (marketListeners.size === 0) {
      if (pollTimer !== null) {
        clearTimeout(pollTimer);
        pollTimer = null;
      }
      if (visibilityBound && typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", handleVisibilityChange);
        visibilityBound = false;
      }
    }
  };
}

const SESSION_SINGLETONS = new Map<string, MarketSessionStatus>();

function canonicalSessions(status: MarketSessionStatus): MarketSessionStatus {
  const key = `${status.cn ? 1 : 0}${status.hk ? 1 : 0}${status.us ? 1 : 0}`;
  let cached = SESSION_SINGLETONS.get(key);
  if (!cached) {
    cached = Object.freeze({ ...status });
    SESSION_SINGLETONS.set(key, cached);
  }
  return cached;
}

function subscribeClock(listener: VoidListener): () => void {
  clockListeners.add(listener);
  if (clockTimer === null && typeof window !== "undefined") {
    const refresh = () => {
      const next = canonicalSessions(getMarketSessions(new Date()));
      if (currentSessions !== next) {
        currentSessions = next;
        notifyClock();
      }
    };
    const initialTick = setTimeout(refresh, 0);
    clockTimer = setInterval(refresh, 60_000);
    return () => {
      clearTimeout(initialTick);
      clockListeners.delete(listener);
      if (clockListeners.size === 0 && clockTimer !== null) {
        clearInterval(clockTimer);
        clockTimer = null;
      }
    };
  }
  return () => {
    clockListeners.delete(listener);
    if (clockListeners.size === 0 && clockTimer !== null) {
      clearInterval(clockTimer);
      clockTimer = null;
    }
  };
}

function seedSessions(updatedAt: string): MarketSessionStatus {
  const parsed = Date.parse(updatedAt);
  return canonicalSessions(
    getMarketSessions(Number.isFinite(parsed) ? new Date(parsed) : new Date(0)),
  );
}

/**
 * Shared client-side near-real-time synchronization for Markets widgets.
 *
 * Starts from the SSR payload (zero layout shift, works with JS off), then
 * refreshes via `/api/markets` once per tab — every 60s when CN/HK/US cash
 * markets are open and every 5m when all are closed, pausing when hidden.
 */
export function useLiveMarkets(initial: MarketsResponse): {
  markets: MarketsResponse;
  sessions: MarketSessionStatus;
} {
  const markets = useSyncExternalStore(
    subscribeMarkets,
    () => {
      if (latestData && Date.parse(latestData.updatedAt) > Date.parse(initial.updatedAt)) {
        return latestData;
      }
      return initial;
    },
    () => initial,
  );

  const fallbackSessions = seedSessions(markets.updatedAt);
  const sessions = useSyncExternalStore(
    subscribeClock,
    () => currentSessions ?? fallbackSessions,
    () => fallbackSessions,
  );

  useEffect(() => {
    if (!latestData || Date.parse(initial.updatedAt) > Date.parse(latestData.updatedAt)) {
      latestData = initial;
    }
    const ageMs = Date.now() - Date.parse(initial.updatedAt);
    if (!Number.isFinite(ageMs) || ageMs > 90_000) {
      void fetchLatestMarkets();
    }
  }, [initial]);

  return { markets, sessions };
}
