import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import { ownerConfig } from "./classroom-auth";

export const geminiCookie = "scholar_gemini";
export const connectionLifetime = 30 * 24 * 60 * 60;
const context = Buffer.from("scholar/gemini/browser-connection/v1");

export function validGeminiKey(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_.-]{20,512}$/.test(value);
}

function encryptionKey() {
  const config = ownerConfig();
  if (!config) return null;
  return Buffer.from(hkdfSync("sha256", config.signingKey, config.tokenHash, context, 32));
}

export function sealGeminiKey(apiKey: string, now = Date.now()): string | null {
  const key = encryptionKey();
  if (!key || !validGeminiKey(apiKey)) return null;
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(context);
  const value = JSON.stringify({ apiKey, expires: now + connectionLifetime * 1000 });
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return [iv, encrypted, cipher.getAuthTag()].map(bytes => bytes.toString("base64url")).join(".");
}

export function geminiConnectionKey(request?: Request, now = Date.now()): string | null {
  if (!request) return null;
  const token = request.headers.get("cookie")?.split(/;\s*/).find(item => item.startsWith(geminiCookie + "="))?.slice(geminiCookie.length + 1);
  if (!token || token.length > 1000 || !/^[\w-]{16}\.[\w-]+\.[\w-]{22}$/.test(token)) return null;
  const key = encryptionKey();
  if (!key) return null;
  try {
    const [iv, data, tag] = token.split(".").map(part => Buffer.from(part, "base64url"));
    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    decipher.setAAD(context);
    const decoded = JSON.parse(Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8"));
    return validGeminiKey(decoded.apiKey) && Number.isSafeInteger(decoded.expires) && decoded.expires > now ? decoded.apiKey : null;
  } catch { return null; }
}
