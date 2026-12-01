import { useCallback, useEffect, useRef, useState } from "react";
import { fetchTopTokens, MontraError } from "@/lib/montra";
import type { MontraToken } from "@/shared/types";

const REFRESH_MS = 60_000;
/** Callers asking within this window share one request (hero and app section mount together). */
const SHARE_MS = 3_000;

const shared = new Map<number, { at: number; promise: Promise<MontraToken[]> }>();

/** One in-flight request per limit, reused by every hook instance that asks right after. */
function fetchShared(limit: number): Promise<MontraToken[]> {
  const hit = shared.get(limit);
  if (hit && Date.now() - hit.at < SHARE_MS) return hit.promise;
  const promise = fetchTopTokens(limit);
  const entry = { at: Date.now(), promise };
  shared.set(limit, entry);
  promise.catch(() => {
    if (shared.get(limit) === entry) shared.delete(limit);
  });
  return promise;
}

export type TokensState =
  | { status: "loading"; tokens: MontraToken[]; updatedAt: null }
  | { status: "ready"; tokens: MontraToken[]; updatedAt: number }
  | { status: "error"; tokens: MontraToken[]; updatedAt: number | null; kind: MontraError["kind"] | "unknown" };

/** Loads the top tokens, refreshes every minute and pauses while the tab is hidden. */
export function useTopTokens(limit = 24): { state: TokensState; retry: () => void } {
  const [state, setState] = useState<TokensState>({ status: "loading", tokens: [], updatedAt: null });
  const lastLoad = useRef(0);
  const inflight = useRef<AbortController | null>(null);

  const load = useCallback(
    async (showLoading: boolean) => {
      inflight.current?.abort();
      const ctrl = new AbortController();
      inflight.current = ctrl;
      if (showLoading) setState((s) => ({ status: "loading", tokens: s.tokens, updatedAt: null }));
      try {
        const tokens = await fetchShared(limit);
        if (ctrl.signal.aborted) return;
        lastLoad.current = Date.now();
        setState({ status: "ready", tokens, updatedAt: lastLoad.current });
      } catch (err) {
        if (ctrl.signal.aborted) return;
        // A failed background refresh keeps the previous data on screen.
        setState((s) =>
          s.status === "ready" && !showLoading
            ? s
            : { status: "error", tokens: s.tokens, updatedAt: s.updatedAt, kind: err instanceof MontraError ? err.kind : "unknown" },
        );
      }
    },
    [limit],
  );

  useEffect(() => {
    void load(true);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load(false);
    }, REFRESH_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible" && Date.now() - lastLoad.current > REFRESH_MS) void load(false);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      inflight.current?.abort();
    };
  }, [load]);

  const retry = useCallback(() => void load(true), [load]);
  return { state, retry };
}
