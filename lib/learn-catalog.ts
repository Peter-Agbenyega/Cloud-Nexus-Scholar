import type { ClassroomResource } from "./classroom-resources";

const origin = "https://learn.microsoft.com";
const catalog = origin + "/api/search";

function resource(row: unknown, video: boolean): ClassroomResource | null {
  if (!row || typeof row !== "object" || !("title" in row) || typeof row.title !== "string"
    || !("url" in row) || typeof row.url !== "string" || !("category" in row)) return null;
  const categories = video ? ["Show"] : ["Documentation", "Training", "Reference", "Credential"];
  if (!categories.includes(String(row.category))) return null;
  try {
    const url = new URL(row.url);
    if (url.origin !== origin || url.username || url.password || !/^\/en-us\/[a-z0-9-]+\//i.test(url.pathname)
      || /^\/en-us\/(?:answers|users|redirect)\//i.test(url.pathname)
      || video !== url.pathname.startsWith("/en-us/shows/")) return null;
    // A show landing page is a series, not an individual watchable episode.
    if (video && url.pathname.split("/").filter(Boolean).length < 4) return null;
    const title = row.title.replace(/<[^>]*>/g, "").trim();
    if (!title || title.length > 400) return null;
    return { title: video ? "Watch: " + title : title, url: url.href };
  } catch { return null; }
}

async function search(query: string, video: boolean, signal: AbortSignal): Promise<ClassroomResource[]> {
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
  const terms = tokens(query);
  const ranked: Array<{ item: ClassroomResource; score: number }> = [];
  for (const row of body.results) {
    const item = resource(row, video);
    if (!item) continue;
    const title = new Set(tokens(row.title));
    const description = new Set(tokens(typeof row.description === "string" ? row.description : ""));
    const score = terms.reduce((total, term) => total + (title.has(term) ? 3 : description.has(term) ? 1 : 0), 0);
    const matches = terms.filter(term => title.has(term) || description.has(term));
    // Skip generic hits (such as Azure security for a question specifically about AWS security).
    if (matches.length < Math.ceil(terms.length * 0.6) || !score) continue;
    if (terms.some(term => ["aws", "amazon", "gcp", "google", "kubernetes", "linux"].includes(term) && !matches.includes(term))) continue;
    ranked.push({item, score});
  }
  return ranked.sort((a, b) => b.score - a.score).map(({item}) => item);
}


const common = new Set("a an and are as at basics beginner beginners can concept concepts describe does explain for fundamentals how i in introduction is me of on overview show the to video videos what with".split(" "));
function tokens(text: string) {
  const terms = text.toLowerCase().split(/[^a-z0-9+#]+/).filter(term => term && !common.has(term));
  return [...new Set(terms.map(term => term !== "kubernetes" && term !== "windows" && term.length > 4 && term.endsWith("s") ? term.slice(0, -1) : term))];
}

export async function searchLearnCatalog(query: string, signal: AbortSignal): Promise<ClassroomResource[]> {
  const terms = query.replace(/\b(?:kubenetes|kubernets|kuberentes|k8s)\b/gi, "Kubernetes");
  const [videos, readings] = await Promise.allSettled([search(terms, true, signal), search(terms, false, signal)]);
  if (videos.status === "rejected" && readings.status === "rejected") throw new Error("Microsoft Learn search is unavailable.");
  const results = [
    ...(videos.status === "fulfilled" ? videos.value.slice(0, 2) : []),
    ...(readings.status === "fulfilled" ? readings.value.slice(0, 4) : []),
  ];
  return Array.from(new Map(results.map(item => [item.url, item])).values());
}
