import { buildCoachRequest, lessonFor, parseQuestion, readCoachResponse } from "@/lib/classroom-coach";
import { classroomResourcesFor } from "@/lib/classroom-resources";

export const runtime = "nodejs";
export const maxDuration = 45;

const endpoint = "https://api.openai.com/v1/responses";
const maxBodyBytes = 40_000;
const recentRequests: number[] = [];

function json(data: unknown, status = 200, headers: Record<string, string> = {}) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store", ...headers } });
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

export async function POST(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return json({ error: "Send the coach a question as JSON." }, 415);
  }
  const question = await readQuestion(request);
  if (!question) return json({ error: "Enter a question of up to 2,000 characters and select a learning level." }, 400);
  const key = process.env.OPENAI_API_KEY;
  if (!key) return json({ error: "The live coach needs a server-side OpenAI connection. Your revision lessons are available." }, 503);

  // A burst limit for the single-owner classroom process, separate from the project's billing controls.
  const now = Date.now();
  while (recentRequests.length && recentRequests[0] <= now - 60_000) recentRequests.shift();
  if (recentRequests.length >= 12) return json({ error: "The coach has received 12 questions in a minute. Try again shortly." }, 429, { "Retry-After": "60" });
  recentRequests.push(now);

  const lesson = lessonFor(question);
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(35_000)]),
      body: JSON.stringify(buildCoachRequest(question, lesson)),
    });
    if (!response.ok) {
      if (response.status === 429) {
        const reason = await response.json().catch(() => null);
        const message = reason?.error?.code === "insufficient_quota"
          ? "This OpenAI project has no available API quota. Check its billing and credit balance."
          : "OpenAI reached a usage limit. Wait a moment and try again.";
        return json({ error: message }, 429);
      }
      if ([401, 403, 404].includes(response.status)) {
        return json({ error: "OpenAI could not authorize the configured project or model. Check the classroom’s server settings." }, 503);
      }
      return json({ error: "OpenAI could not complete the lesson. Try again shortly." }, 502);
    }
    const explanation = readCoachResponse(await response.json());
    if (!explanation) return json({ error: "The coach could not finish this explanation. Try a shorter or more specific question." }, 502);
    let resources = classroomResourcesFor(question.question);
    if (!resources.length && lesson) resources = classroomResourcesFor(lesson.title + " " + lesson.source);
    if (!resources.length && /\b(again|that|those|this|it|another|more|example|video)\b/i.test(question.question)) {
      const previous = question.history.filter(turn => turn.role === "user").at(-1);
      if (previous) resources = classroomResourcesFor(question.question + " " + previous.content);
    }
    if (lesson) {
      resources = [...resources, { title: lesson.course + " · " + lesson.title, url: "/revision?lesson=" + encodeURIComponent(lesson.id) }];
    }
    return json({ ...explanation, resources });
  } catch {
    return json({ error: "The classroom could not reach OpenAI in time. Your revision lessons are available." }, 503);
  }
}
