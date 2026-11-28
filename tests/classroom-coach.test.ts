import { POST } from "@/app/api/classroom/route";
import { buildCoachRequest, lessonFor, parseQuestion, readCoachResponse } from "@/lib/classroom-coach";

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
    expect(request.max_output_tokens).toBeLessThan(1000);
    expect(request.input[0].content).toContain("Why use a badge?");
    expect(request.input[0].content).toContain(lesson.title);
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
    expect((await ask({ ...valid, question: "q".repeat(2001) })).status).toBe(400);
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

  it("consumes only complete structured items and omits an unrenderable diagram", () => {
    expect(readCoachResponse(envelope)).toMatchObject(reply);
    expect(readCoachResponse({ ...envelope, status: "incomplete" })).toBeNull();
    const malformed = { ...reply, diagram: { title: "One", steps: ["A"] } };
    const response = readCoachResponse({ status: "completed", output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify(malformed) }] }] });
    expect(response?.answer).toBe(reply.answer);
    expect(response?.diagram).toBeUndefined();
  });
});
