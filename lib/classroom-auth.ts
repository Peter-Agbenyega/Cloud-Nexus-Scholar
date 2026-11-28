const encoder = new TextEncoder();
export const sessionLifetime = 8 * 60 * 60;
export const sessionCookie = "scholar_owner";
export const privateHeaders = {
  "Cache-Control": "private, no-store, max-age=0",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "Referrer-Policy": "same-origin",
};

export interface OwnerConfig {
  tokenHash: string;
  signingKey: string;
}

export function ownerConfig(): OwnerConfig | null {
  const tokenHash = process.env.SCHOLAR_OWNER_TOKEN_HASH;
  const signingKey = process.env.SCHOLAR_SESSION_SECRET;
  if (!tokenHash || !/^[a-f0-9]{64}$/.test(tokenHash) || !signingKey || signingKey.length < 32) return null;
  return { tokenHash, signingKey };
}

function encode(data: Uint8Array): string {
  return btoa(String.fromCharCode(...data)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decode(data: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(data.replace(/-/g, "+").replace(/_/g, "/")), char => char.charCodeAt(0));
}

function sessionKey(config: OwnerConfig) {
  return crypto.subtle.importKey("raw", encoder.encode(config.signingKey), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

export async function verifyOwnerPassword(password: string, config: OwnerConfig): Promise<boolean> {
  if (!password || password.length > 512) return false;
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(password)));
  let mismatch = 0;
  for (let i = 0; i < hash.length; i++) {
    mismatch |= hash[i] ^ Number.parseInt(config.tokenHash.slice(i * 2, i * 2 + 2), 16);
  }
  return mismatch === 0;
}

export async function issueSession(config: OwnerConfig, now = Date.now()): Promise<string> {
  const expires = Math.floor(now / 1000) + sessionLifetime;
  const body = `v1.${expires}.${encode(crypto.getRandomValues(new Uint8Array(16)))}`;
  const signature = await crypto.subtle.sign("HMAC", await sessionKey(config), encoder.encode(body + "." + config.tokenHash));
  return body + "." + encode(new Uint8Array(signature));
}

export async function verifySession(token: string | undefined, config: OwnerConfig | null, now = Date.now()): Promise<boolean> {
  if (!config || !token || !/^v1\.\d{10}\.[\w-]{22}\.[\w-]{43}$/.test(token)) return false;
  const [version, expiry, nonce, signature] = token.split(".");
  const secondsRemaining = Number(expiry) - Math.floor(now / 1000);
  if (secondsRemaining <= 0 || secondsRemaining > sessionLifetime) return false;
  const data = encoder.encode([version, expiry, nonce, config.tokenHash].join("."));
  return crypto.subtle.verify("HMAC", await sessionKey(config), decode(signature), data);
}

export function localPage(value: string | null): string {
  if (!value || !/^\/(?!\/)/.test(value) || /[\\\s\x00-\x1f\x7f]/.test(value)) return "/";
  try {
    const base = "https://scholar.invalid";
    const url = new URL(value, base);
    if (url.origin !== base || url.pathname.startsWith("//") || /^\/(?:api|_next|sign-in)(?:\/|$)/i.test(url.pathname)) return "/";
    return url.pathname + url.search;
  } catch { return "/"; }
}

// Next can canonicalize 127.0.0.1 to localhost. Preserve the actual browser host
// when redirecting so the owner session cookie stays on the same origin.
export function requestOrigin(request: Request): string {
  const target = new URL(request.url);
  const host = request.headers.get("host");
  if (host) target.host = host;
  return target.origin;
}

export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  return Boolean(origin && origin !== "null" && origin === requestOrigin(request));
}

export function secureTransport(request: Request): boolean {
  return new URL(request.url).protocol === "https:";
}

export function usableTransport(request: Request): boolean {
  if (secureTransport(request)) return true;
  const host = request.headers.get("host") ?? new URL(request.url).host;
  return /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host);
}
