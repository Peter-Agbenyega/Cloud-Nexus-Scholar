import { NextResponse } from "next/server";
import { privateHeaders, secureTransport, sameOrigin, usableTransport } from "@/lib/classroom-auth";
import { connectionLifetime, geminiConnectionKey, geminiCookie, sealGeminiKey, validGeminiKey } from "@/lib/classroom-gemini-connection";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function reply(data: object, status = 200) {
  return NextResponse.json(data, { status, headers: privateHeaders });
}

export function GET(request: Request) {
  return reply({ browserConnected: Boolean(geminiConnectionKey(request)), projectConnected: Boolean(process.env.SCHOLAR_GEMINI_API_KEY || process.env.GEMINI_API_KEY) });
}

function cookieResponse(request: Request, sealed: string) {
  const response = reply({ browserConnected: Boolean(sealed) });
  response.cookies.set(geminiCookie, sealed, {
    httpOnly: true, sameSite: "strict", secure: secureTransport(request),
    path: "/api/classroom", maxAge: sealed ? connectionLifetime : 0,
  });
  return response;
}

async function readKey(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 1200) { await reader.cancel(); return null; }
      chunks.push(value);
    }
    const data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    return typeof data?.key === "string" ? data.key.trim() : null;
  } catch { return null; }
  finally { reader.releaseLock(); }
}

export async function POST(request: Request) {
  if (!sameOrigin(request) || !usableTransport(request)) return reply({ error: "Open this form in your classroom." }, 403);
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") return reply({ error: "Submit your key using the connection form." }, 415);
  const key = await readKey(request);
  if (!validGeminiKey(key)) return reply({ error: "Copy the full API key from Google AI Studio and try again." }, 400);
  const model = process.env.SCHOLAR_GEMINI_MODEL || "gemini-3.8-flash";
  try {
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model), {
      headers: { "x-goog-api-key": key }, cache: "no-store", redirect: "error",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(12_000)]),
    });
    if (!response.ok) {
      if (response.status === 429) return reply({ error: "Google reached a usage limit. Wait a moment and try connecting again." }, 429);
      if (response.status === 404) return reply({ error: "Google could not find the classroom’s configured Gemini model. Check model access in AI Studio." }, 422);
      if (response.status >= 500) return reply({ error: "Google is temporarily unavailable. Try connecting again shortly." }, 503);
      return reply({ error: "Google could not verify access with this key. In AI Studio, check the project, key restrictions, and access to the Gemini API." }, 422);
    }
    const metadata = await response.json();
    if (!Array.isArray(metadata?.supportedGenerationMethods) || !metadata.supportedGenerationMethods.includes("generateContent")) {
      return reply({ error: "Google did not confirm text generation for the configured model. Check model access in AI Studio." }, 422);
    }
    const sealed = sealGeminiKey(key);
    if (!sealed) return reply({ error: "The classroom could not save this connection. Check the private owner settings." }, 503);
    return cookieResponse(request, sealed);
  } catch {
    return reply({ error: "The classroom could not reach Google to check your key. Try again shortly." }, 503);
  }
}

export function DELETE(request: Request) {
  if (!sameOrigin(request) || !usableTransport(request)) return reply({ error: "Open this form in your classroom." }, 403);
  return cookieResponse(request, "");
}
