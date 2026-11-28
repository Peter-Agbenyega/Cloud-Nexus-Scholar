import { searchLearnCatalog } from "@/lib/learn-catalog";

export const runtime = "nodejs";
export const maxDuration = 15;
const headers = { "Cache-Control": "private, no-store" };

async function readQuery(request: Request) {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return "";
  const reader = request.body?.getReader();
  if (!reader) return "";
  let length = 0;
  const chunks: Uint8Array[] = [];
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > 4096) { await reader.cancel(); return ""; }
      chunks.push(value);
    }
    const body: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!body || typeof body !== "object" || Object.keys(body).length !== 1 || !("q" in body) || typeof body.q !== "string") return "";
    const query = body.q.trim().replace(/\s+/g, " ");
    return query.length >= 2 && query.length <= 240 ? query : "";
  } catch { return ""; }
  finally { reader.releaseLock(); }
}

export async function POST(request: Request) {
  const query = await readQuery(request);
  if (!query) return Response.json({ error: "Enter a search topic between 2 and 240 characters." }, { status: 400, headers });
  try {
    const resources = await searchLearnCatalog(query, AbortSignal.any([request.signal, AbortSignal.timeout(9000)]));
    return Response.json({ resources }, { headers });
  } catch {
    return Response.json({ error: "Microsoft Learn search is unavailable. Your saved learning links are still available." }, { status: 503, headers });
  }
}
