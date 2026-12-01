import type { IncomingMessage, ServerResponse } from "node:http";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ADDRESS = /^0x[0-9a-f]{40}$/i;
const CID = /^[A-Za-z0-9]{10,128}$/;
const MAX_BYTES = 5 * 1024 * 1024;
const TOTAL_TIMEOUT_MS = 8000;
const META_TIMEOUT_MS = 5000;
const MAX_REDIRECTS = 3;
const TOKEN_API = `${process.env.TOKENS_API_BASE ?? ""}/`;
const OK_CACHE = "public, s-maxage=86400, max-age=86400, stale-while-revalidate=604800";
const FAIL_CACHE = "public, s-maxage=300";

interface Image {
  type: string;
  body: Buffer;
}

function fail(res: ServerResponse, status: number, message: string): void {
  res.statusCode = status;
  res.setHeader("content-type", "text/plain; charset=utf-8");
  if (status === 404) res.setHeader("cache-control", FAIL_CACHE);
  res.end(message);
}

function privateIp(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 198 && (b === 18 || b === 19))
    );
  }
  const v = ip.toLowerCase();
  if (v.startsWith("::ffff:")) return privateIp(v.slice(7));
  return v === "::" || v === "::1" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe8") ||
    v.startsWith("fe9") || v.startsWith("fea") || v.startsWith("feb");
}

/** https only, no IP-literal hosts, no hosts resolving to private ranges. */
async function safeUrl(raw: string): Promise<URL | null> {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || u.username || u.password) return null;
  const host = u.hostname.toLowerCase();
  if (isIP(host.replace(/^\[|\]$/g, "")) !== 0 || host.startsWith("[")) return null;
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal") || !host.includes(".")) return null;
  try {
    const addrs = await lookup(host, { all: true });
    if (addrs.length === 0 || addrs.some((a) => privateIp(a.address))) return null;
  } catch {
    return null;
  }
  return u;
}

async function readCapped(r: Response): Promise<Buffer | null> {
  const declared = Number(r.headers.get("content-length") ?? "0");
  if (declared > MAX_BYTES || !r.body) return null;
  const chunks: Buffer[] = [];
  let total = 0;
  const reader = r.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > MAX_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks);
}

/** Fetch one candidate URL (manual redirects, each hop re-validated). */
async function fetchImage(raw: string, signal: AbortSignal): Promise<Image | null> {
  let current = raw;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const u = await safeUrl(current);
    if (!u) return null;
    const r = await fetch(u, { redirect: "manual", signal });
    if (r.status >= 300 && r.status < 400) {
      const loc = r.headers.get("location");
      if (!loc) return null;
      current = new URL(loc, u).toString();
      continue;
    }
    const type = r.headers.get("content-type") ?? "";
    if (!r.ok || !type.toLowerCase().startsWith("image/")) return null;
    const body = await readCapped(r);
    return body ? { type, body } : null;
  }
  return null;
}

function ipfsCid(raw: string): string | null {
  const m = raw.match(/^ipfs:\/\/(?:ipfs\/)?([^/?#]+)/i) ?? raw.match(/\/ipfs\/([^/?#]+)/i);
  return m && CID.test(m[1]) ? m[1] : null;
}

async function resolveImage(imageUrl: string, signal: AbortSignal): Promise<Image | null> {
  const cid = ipfsCid(imageUrl);
  if (!cid) return fetchImage(imageUrl, signal);
  const candidates = [
    ...(imageUrl.startsWith("https:") ? [imageUrl] : []),
    `https://gateway.pinata.cloud/ipfs/${cid}`,
    `https://ipfs.io/ipfs/${cid}`,
    `https://dweb.link/ipfs/${cid}`,
  ];
  for (const c of [...new Set(candidates)]) {
    try {
      const img = await fetchImage(c, signal);
      if (img) return img;
    } catch {
      if (signal.aborted) return null;
    }
  }
  return null;
}

async function tokenImageUrl(address: string): Promise<string | null> {
  const r = await fetch(`${TOKEN_API}${address.toLowerCase()}`, {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(META_TIMEOUT_MS),
  });
  if (!r.ok) return null;
  const j = (await r.json()) as { imageUrl?: unknown; token?: { imageUrl?: unknown } | null };
  const v = j.token?.imageUrl ?? j.imageUrl;
  return typeof v === "string" && v.length > 0 ? v : null;
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== "GET" && req.method !== "HEAD") {
    fail(res, 405, "method not allowed");
    return;
  }
  const params = new URL(req.url ?? "/", "http://localhost").searchParams;
  const address = params.get("a");
  const id = params.get("id");
  let image: Image | null = null;
  try {
    const signal = AbortSignal.timeout(TOTAL_TIMEOUT_MS);
    if (address !== null) {
      if (!ADDRESS.test(address)) {
        fail(res, 400, "bad address");
        return;
      }
      const imageUrl = await tokenImageUrl(address);
      if (imageUrl) image = await resolveImage(imageUrl, signal);
    } else if (id !== null && UUID.test(id)) {
      image = await fetchImage(`${process.env.IMAGES_API_BASE ?? ""}/${id.toLowerCase()}/image`, signal);
    } else {
      fail(res, 400, "bad id");
      return;
    }
  } catch {
    image = null;
  }
  if (!image) {
    fail(res, 404, "not found");
    return;
  }
  res.statusCode = 200;
  res.setHeader("content-type", image.type);
  res.setHeader("content-length", String(image.body.length));
  res.setHeader("x-content-type-options", "nosniff");
  if (image.type.toLowerCase().startsWith("image/svg")) {
    res.setHeader("content-security-policy", "default-src 'none'; style-src 'unsafe-inline'");
  }
  res.setHeader("cache-control", OK_CACHE);
  res.end(image.body);
}
