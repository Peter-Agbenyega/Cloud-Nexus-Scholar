import { buildCoachRequest, buildGeminiRequest, lessonFor, parseQuestion, readCoachResponse, readGeminiResponse, type CoachProvider } from "@/lib/classroom-coach";
import { geminiConnectionKey } from "@/lib/classroom-gemini-connection";
import { enrichCoachResources } from "@/lib/coach-resources";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

const maxBodyBytes = 460_000;
const recentRequests: number[] = [];
const providerNames = { openai: "OpenAI", gemini: "Gemini" };

function json(data: unknown, status = 200, headers: Record<string, string> = {}) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store", ...headers } });
}

function keysFor(request: Request) {
  return {
    openai: process.env.SCHOLAR_OPENAI_API_KEY || process.env.OPENAI_API_KEY,
    gemini: geminiConnectionKey(request) || process.env.SCHOLAR_GEMINI_API_KEY || process.env.GEMINI_API_KEY,
  };
}

export function GET(request: Request) {
  const keys = keysFor(request);
  return json({ providers: (["openai", "gemini"] as const).filter(provider => Boolean(keys[provider])) });
}

async function readQuestion(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const parts: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBodyBytes) {
        await reader.cancel();
        return null;
      }
      parts.push(value);
    }
    return parseQuestion(JSON.parse(Buffer.concat(parts).toString("utf8")));
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

async function providerError(provider: CoachProvider, response: Response) {
  const name = providerNames[provider];
  if (response.status === 429) {
    const reason = await response.json().catch(() => null);
    const message = provider === "openai" && reason?.error?.code === "insufficient_quota"
      ? "This OpenAI project has no available API quota. Check its billing and credit balance."
      : name + " reached an API usage limit. Check the project's quota or try again shortly.";
    return json({ error: message }, 429);
  }
  if ([400, 401, 403, 404].includes(response.status)) {
    return json({ error: name + " could not use the configured key, model, or request. Check the classroom's provider connection." }, 503);
  }
  return json({ error: name + " could not complete this answer. Try again shortly." }, 502);
}

export async function POST(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return json({ error: "Send the coach a question as JSON." }, 415);
  }
  const question = await readQuestion(request);
  if (!question) return json({ error: "Enter a question of up to 8,000 characters and select a valid learning level and coach." }, 400);
  const keys = keysFor(request);
  const provider = question.provider ?? (keys.openai || !keys.gemini ? "openai" : "gemini");
  const key = keys[provider];
  const name = providerNames[provider];
  if (!key) return json({ error: name + " is not connected to this classroom. Choose a connected coach or open a saved revision lesson." }, 503);

  const now = Date.now();
  while (recentRequests.length && recentRequests[0] <= now - 60_000) recentRequests.shift();
  if (recentRequests.length >= 12) return json({ error: "The coach has received 12 questions in a minute. Try again shortly." }, 429, { "Retry-After": "60" });
  recentRequests.push(now);

  const lesson = lessonFor(question);
  const google = provider === "gemini";
  const model = process.env.SCHOLAR_GEMINI_MODEL || "gemini-3.8-flash";
  const endpoint = google
    ? "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent"
    : "https://api.openai.com/v1/responses";
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (google) headers["x-goog-api-key"] = key;
  else headers.Authorization = "Bearer " + key;
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(54_000)]);
  try {
    // Only an explicit output-token cutoff merits a second generation. Never replay quota errors or refusals.
    for (const budget of [4608, 9216]) {
      const response = await fetch(endpoint, {
        method: "POST", headers, cache: "no-store", redirect: "error", signal,
        body: JSON.stringify(google ? buildGeminiRequest(question, lesson, budget) : buildCoachRequest(question, lesson, budget)),
      });
      if (!response.ok) return await providerError(provider, response);
      const payload = await response.json();
      if (google ? payload?.candidates?.[0]?.finishReason === "MAX_TOKENS"
                 : payload?.status === "incomplete" && payload?.incomplete_details?.reason === "max_output_tokens") continue;
      const result = google ? readGeminiResponse(payload) : readCoachResponse(payload);
      if (!result) return json({ error: name + " did not return a complete classroom answer. Try asking about the specific concept you want to learn." }, 502);
      const { topic, ...explanation } = result;
      const lessonText = { ...explanation, resources: [] };
      const answer = await enrichCoachResources(lessonText, question, topic, request.signal).catch(() => lessonText);
      return json({ ...answer, provider });
    }
    return json({ error: name + " reached its output limit. Ask for one part of the lesson at a time." }, 502);
  } catch {
    return json({ error: "The classroom could not finish the request to " + name + ". Your earlier conversation is available to retry." }, 503);
  }
}
