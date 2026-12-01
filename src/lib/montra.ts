import type { MontraToken } from "../shared/types";

const TIMEOUT_MS = 10000;

export type MontraErrorKind = "timeout" | "network" | "http" | "rate-limit" | "parse";

export class MontraError extends Error {
  readonly kind: MontraErrorKind;
  readonly status: number | null;

  constructor(kind: MontraErrorKind, message: string, status: number | null = null) {
    super(message);
    this.name = "MontraError";
    this.kind = kind;
    this.status = status;
  }
}

/** Top Montra tokens by market cap, served by our own /api/tokens endpoint. */
export async function fetchTopTokens(limit = 24, signal?: AbortSignal): Promise<MontraToken[]> {
  const size = Math.min(Math.max(Math.floor(limit), 1), 50);
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`/api/tokens?limit=${size}`, {
      headers: { accept: "application/json" },
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    if (err instanceof DOMException && (err.name === "TimeoutError" || err.name === "AbortError")) {
      throw new MontraError("timeout", "Request timed out");
    }
    throw new MontraError("network", "Could not reach the server");
  }
  if (res.status === 429) throw new MontraError("rate-limit", "Too many requests", 429);
  if (!res.ok) throw new MontraError("http", `Server answered ${res.status}`, res.status);

  let body: unknown;
  try {
    body = await res.json();
  } catch {
    throw new MontraError("parse", "Invalid response");
  }
  const list = (body as { tokens?: unknown } | null)?.tokens;
  if (!Array.isArray(list)) throw new MontraError("parse", "Invalid response");
  return list as MontraToken[];
}
