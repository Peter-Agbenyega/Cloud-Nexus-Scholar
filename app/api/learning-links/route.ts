export const runtime = "nodejs";
export const maxDuration = 15;

const catalog = "https://learn.microsoft.com/api/search";
const origin = "https://learn.microsoft.com";
const headers = { "Cache-Control": "private, no-store" };
type Resource = { title: string; url: string };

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

function resource(row: unknown, video: boolean): Resource | null {
  if (!row || typeof row !== "object" || !("title" in row) || typeof row.title !== "string"
    || !("url" in row) || typeof row.url !== "string" || !("category" in row)) return null;
  const categories = video ? ["Show"] : ["Documentation", "Training", "Reference", "Credential"];
  if (!categories.includes(String(row.category))) return null;
  try {
    const url = new URL(row.url);
    if (url.origin !== origin || url.username || url.password || !/^\/en-us\/[a-z0-9-]+\//i.test(url.pathname)
      || /^\/en-us\/(?:answers|users|redirect)\//i.test(url.pathname)
      || video !== url.pathname.startsWith("/en-us/shows/")) return null;
    const title = row.title.replace(/<[^>]*>/g, "").trim();
    if (!title || title.length > 400) return null;
    return { title: video ? "Watch: " + title : title, url: url.href };
  } catch { return null; }
}

async function search(query: string, video: boolean, signal: AbortSignal): Promise<Resource[]> {
  const url = new URL(catalog);
  url.searchParams.set("search", query);
  url.searchParams.set("locale", "en-us");
  url.searchParams.set("$top", video ? "3" : "6");
  url.searchParams.set("$filter", video ? "category eq 'Show'" : "category eq 'Documentation' or category eq 'Training' or category eq 'Reference' or category eq 'Credential'");
  const response = await fetch(url, { signal, redirect: "error", cache: "no-store", headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error("The learning catalog is unavailable.");
  const body: unknown = await response.json();
  if (!body || typeof body !== "object" || !("results" in body) || !Array.isArray(body.results)) throw new Error("The learning catalog returned an unexpected response.");
  // Learn sometimes ranks a broad landing page above a page that names the exact topic.
  const stopWords = new Set(["a", "an", "and", "are", "can", "do", "does", "explain", "for", "how", "i", "in", "is", "me", "of", "on", "show", "the", "to", "video", "what", "with"]);
  const terms = query.toLowerCase().split(/[^a-z0-9+#]+/).filter(term => term && !stopWords.has(term));
  const ranked: Array<{ item: Resource; score: number }> = [];
  for (const row of body.results) {
    const item = resource(row, video);
    if (!item) continue;
    const title = row.title.toLowerCase();
    const description = typeof row.description === "string" ? row.description.toLowerCase() : "";
    const score = terms.reduce((total, term) => total + (title.includes(term) ? 3 : description.includes(term) ? 1 : 0), 0);
    if (score > 0 || !terms.length) ranked.push({item, score});
  }
  return ranked.sort((a, b) => b.score - a.score).map(({item}) => item);
}

export async function POST(request: Request) {
  const query = await readQuery(request);
  if (!query) return Response.json({ error: "Enter a search topic between 2 and 240 characters." }, { status: 400, headers });
  const terms = query.replace(/\b(?:kubenetes|kubernets|kuberentes|k8s)\b/gi, "Kubernetes");
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(10000)]);
  const [videos, readings] = await Promise.allSettled([search(terms, true, signal), search(terms, false, signal)]);
  if (videos.status === "rejected" && readings.status === "rejected") {
    return Response.json({ error: "Microsoft Learn search is unavailable. Your saved learning links are still available." }, { status: 503, headers });
  }
  const results = [
    ...(videos.status === "fulfilled" ? videos.value.slice(0, 2) : []),
    ...(readings.status === "fulfilled" ? readings.value.slice(0, 4) : []),
  ];
  return Response.json({ resources: Array.from(new Map(results.map(item => [item.url, item])).values()) }, { headers });
}
