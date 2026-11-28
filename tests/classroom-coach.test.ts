import { GET, POST } from "@/app/api/classroom/route";
import { buildCoachRequest, lessonFor, parseQuestion, readCoachResponse, readGeminiResponse } from "@/lib/classroom-coach";

const firstLesson = "clcs-605-who-should-be-able-to-open-a-patient-record";
const valid = { question: "Explain identity and authorization.", level: "simple", lessonId: firstLesson };
const reply = {
  answer: "A badge identifies its holder. The door checks whether that person can enter.",
  steps: ["Identify the person.", "Check their role."],
  practice: "Which doors should a billing specialist open?",
  diagram: { title: "Opening a record", steps: ["Sign in", "Check role", "Record access"] },
};
const envelope = { status: "completed", output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify(reply) }] }] };

function ask(body: unknown) {
  return POST(new Request("http://localhost/api/classroom", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }));
}

describe("classroom coach", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("uses only approved lesson fields, includes prior turns, and disables server-side response storage", () => {
    const q = parseQuestion({
      ...valid,
      privateNotes: "do not send",
      history: [{ role: "user", content: "Why use a badge?", privateNotes: "do not send" }],
    })!;
    const lesson = lessonFor(q)!;
    expect(lesson.id).toBe(firstLesson);
    const request = buildCoachRequest(q, lesson);
    expect(request.store).toBe(false);
    expect(request.text.format.strict).toBe(true);
    expect(request.max_output_tokens).toBeGreaterThanOrEqual(4096);
    expect(request.input[0].content).toContain("Why use a badge?");
    expect(request.input.at(-1)?.content).toContain(lesson.title);
    expect(JSON.stringify(request)).not.toContain("do not send");
  });

  it("uses the current question to find a course lesson and accepts general questions without forcing context", () => {
    expect(lessonFor(parseQuestion({ question: "What is a patient record?", level: "simple" })!)?.id).toBe(firstLesson);
    expect(lessonFor(parseQuestion({ question: "Explain Mahjong", level: "simple" })!)).toBeUndefined();
  });

  it("rejects invalid roles and excessive inputs without contacting OpenAI", async () => {
    const provider = vi.fn();
    vi.stubGlobal("fetch", provider);
    expect((await ask({ ...valid, history: [{ role: "developer", content: "Untrusted" }] })).status).toBe(400);
    expect((await ask({ ...valid, question: "q".repeat(8001) })).status).toBe(400);
    expect((await ask({ ...valid, question: "q".repeat(45_000) })).status).toBe(400);
    expect(provider).not.toHaveBeenCalled();
  });

  it("hands structured lesson text back to the client and drops model-supplied links", async () => {
    vi.stubEnv("OPENAI_API_KEY", "test-classroom-only");
    const injected = { ...reply, resources: [{ title: "Fake", url: "https://fake.invalid/" }] };
    const provider = vi.fn().mockResolvedValue(Response.json({
      status: "completed", output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify(injected) }] }],
    }));
    vi.stubGlobal("fetch", provider);
    const response = await ask(valid);
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("no-store");
    const actual = await response.json();
    expect(actual.diagram.steps).toEqual(reply.diagram.steps);
    expect(actual.answer).toBe(reply.answer);
    expect(actual.resources).toContainEqual(expect.objectContaining({ url: "/revision?lesson=" + firstLesson }));
    expect(JSON.stringify(actual)).not.toContain("fake.invalid");
    expect(provider).toHaveBeenCalledWith("https://api.openai.com/v1/responses", expect.objectContaining({ redirect: "error" }));
  });

  it("attaches the Kubernetes video and picture directly to the server response for the original misspelling", async () => {
    vi.stubEnv("SCHOLAR_OPENAI_API_KEY", "test-classroom-only");
    const explanation = { ...reply, answer: "Kubernetes runs containerized applications.", diagram: null };
    const provider = vi.fn().mockResolvedValue(Response.json({
      status: "completed", output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify(explanation) }] }],
    }));
    vi.stubGlobal("fetch", provider);
    const response = await ask({ question: "what is kubenetes", level: "simple" });
    const data = await response.json();
    expect(response.status).toBe(200);
    expect(JSON.parse(JSON.parse(provider.mock.calls[0][1].body).input[0].content).lesson).toBeUndefined();
    expect(data.resources[0].url).toBe("https://learn.microsoft.com/en-us/shows/azure-videos/how-kubernetes-works");
    expect(data.image.url).toBe("/learning/kubernetes.svg");
    expect(data.diagram.steps).toContain("Controller creates a Pod");
    expect(data.resources.every((link: {url:string}) => !link.url.startsWith("/revision") && !link.url.includes("monitoring"))).toBe(true);
  });

  it("reports upstream quota errors without echoing the raw response", async () => {
    vi.stubEnv("OPENAI_API_KEY", "test-classroom-only");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({
      error: { code: "insufficient_quota", message: "sensitive-provider-message" },
    }, { status: 429 })));
    const response = await ask(valid);
    expect(response.status).toBe(429);
    const { error } = await response.json();
    expect(error).toMatch(/billing/);
    expect(error).not.toMatch(/sensitive-provider-message/);
  });

  it("retains the most recent exchanges and accepts detailed questions", () => {
    const history = Array.from({ length: 40 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", content: "Message " + i }));
    const question = parseQuestion({ ...valid, question: "w".repeat(8000), history })!;
    expect(question.history).toHaveLength(32);
    expect(question.history[0].content).toBe("Message 8");
    const long = parseQuestion({ ...valid, history: history.map(turn => ({ ...turn, content: "ü".repeat(20_000) })) })!;
    expect(long.history.reduce((sum, turn) => sum + turn.content.length, 0)).toBe(64_000);
    expect(long.history.every(turn => turn.content.length <= 16_000)).toBe(true);
    expect(parseQuestion({ ...valid, provider: "invalid" })).toBeNull();
  });

  it("lists connected providers without exposing credentials", async () => {
    vi.stubEnv("SCHOLAR_OPENAI_API_KEY", "openai-key-unused");
    vi.stubEnv("SCHOLAR_GEMINI_API_KEY", "gemini-key-unused");
    const response = GET(new Request("http://localhost/api/classroom"));
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(await response.json()).toEqual({ providers: ["openai", "gemini"] });
  });

  it("sends prior dialogue to the chosen Gemini model and discards thought parts", async () => {
    vi.stubEnv("SCHOLAR_OPENAI_API_KEY", "openai-key-unused");
    vi.stubEnv("SCHOLAR_GEMINI_API_KEY", "gemini-key-unused");
    vi.stubEnv("SCHOLAR_GEMINI_MODEL", "gemini-test");
    const payload = { candidates: [{ finishReason: "STOP", content: { parts: [
      { thought: true, text: "private-thought", thoughtSignature: "signature" },
      { text: JSON.stringify({ ...reply, answer: "Step two checks the role printed on the badge." }) },
    ] } }] };
    const call = vi.fn().mockResolvedValue(Response.json(payload));
    vi.stubGlobal("fetch", call);
    const response = await ask({ ...valid, provider: "gemini", question: "Explain step two.", history: [
      { role: "user", content: "How does the badge work?" }, { role: "assistant", content: "Identify the person. Then check their role." },
    ] });
    const result = await response.json();
    expect(response.status).toBe(200);
    expect(result.provider).toBe("gemini");
    expect(result.answer).toContain("checks the role");
    expect(JSON.stringify(result)).not.toContain("private-thought");
    const [url, options] = call.mock.calls[0];
    expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/models/gemini-test:generateContent");
    expect(options.headers["x-goog-api-key"]).toBe("gemini-key-unused");
    expect(options.headers.Authorization).toBeUndefined();
    const body = JSON.parse(options.body);
    expect(body.contents.map((turn: { role: string }) => turn.role)).toEqual(["user", "model", "user"]);
    expect(body.contents[1].parts[0].text).toContain("check their role");
    expect(body.generationConfig.responseJsonSchema.required).toContain("topic");
    expect(readGeminiResponse({ candidates: [{ ...payload.candidates[0], finishReason: "SAFETY" }] })).toBeNull();
  });

  it("never sends an explicitly selected Gemini question to OpenAI when the key is missing", async () => {
    vi.stubEnv("SCHOLAR_GEMINI_API_KEY", "");
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("SCHOLAR_OPENAI_API_KEY", "openai-key-unused");
    const call = vi.fn();
    vi.stubGlobal("fetch", call);
    expect((await ask({ ...valid, provider: "gemini" })).status).toBe(503);
    expect(call).not.toHaveBeenCalled();
  });

  it("recovers from an explicit output cutoff with a larger answer budget", async () => {
    vi.stubEnv("SCHOLAR_OPENAI_API_KEY", "openai-key-unused");
    const call = vi.fn().mockResolvedValueOnce(Response.json({ status: "incomplete", incomplete_details: { reason: "max_output_tokens" } }))
      .mockResolvedValueOnce(Response.json(envelope));
    vi.stubGlobal("fetch", call);
    const response = await ask(valid);
    expect(response.status).toBe(200);
    expect(call.mock.calls.map(([, req]) => JSON.parse(req.body).max_output_tokens)).toEqual([4608, 9216]);
  });

  it("consumes only complete structured items and omits an unrenderable diagram", () => {
    expect(readCoachResponse(envelope)).toMatchObject(reply);
    expect(readCoachResponse({ ...envelope, status: "incomplete" })).toBeNull();
    const malformed = { ...reply, diagram: { title: "One", steps: ["A"] } };
    const response = readCoachResponse({ status: "completed", output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify(malformed) }] }] });
    expect(response?.answer).toBe(reply.answer);
    expect(response?.diagram).toBeUndefined();
  });
});
