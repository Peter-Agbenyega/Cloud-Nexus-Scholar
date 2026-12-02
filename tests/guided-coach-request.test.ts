import { buildCoachRequest, buildGeminiRequest, lessonFor, parseQuestion } from "@/lib/classroom-coach";
import { POST } from "@/app/api/classroom/route";
import { guidedLessonById } from "@/lib/guided-lessons";

describe("guided lesson tutor", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  it.each(["plain", "analogy", "professional", "check", "complete"])("grounds both providers in the selected page and %s step", step => {
    const question = parseQuestion({ question: "Why does that happen?", level: "simple", lessonId: "network-switches",
      lessonStep: step, history: [{ role: "assistant", content: "The switch knows the printer’s port." }],
      material: "forged page", notes: "private notes" })!;
    const page = lessonFor(question);
    const openAI = buildCoachRequest(question, page);
    const gemini = buildGeminiRequest(question, page);
    const payload = JSON.parse(openAI.input[1].content);
    expect(payload.lesson.title).toBe("Understanding Network Switches");
    expect(payload.lesson.activeStep).toBe(step);
    expect(payload.lesson.material.professional).toContain("destination MAC address");
    expect(payload.lesson.material.sources).toEqual(guidedLessonById("network-switches")!.sources);
    expect(gemini.contents[1].parts[0].text).toBe(openAI.input[1].content);
    expect(openAI.input[0].content).toContain("printer");
    expect(JSON.stringify(openAI.input)).not.toMatch(/forged page|private notes/);
  });

  it("rejects an invalid guided step or a step for an unknown page", () => {
    const base = { question: "Why?", level: "simple", lessonStep: "check" };
    expect(parseQuestion({ ...base, lessonId: "missing-page" })).toBeNull();
    expect(parseQuestion({ ...base, lessonId: "linux-permissions", lessonStep: "bogus" })).toBeNull();
  });

  it("returns the current page's curated sources and never sends the conversation to an external research service", async () => {
    vi.stubEnv("SCHOLAR_OPENAI_API_KEY", "synthetic-test-key");
    const content = { type: "output_text", text: JSON.stringify({ answer: "The switch learns the port from the incoming frame.",
      steps: [], practice: "", topic: "networking", resources: [{ title: "Untrusted", url: "https://invalid.example" }] }) };
    const provider = vi.fn().mockResolvedValue(Response.json({ status: "completed", output: [{ type: "message", content: [content] }] }));
    vi.stubGlobal("fetch", provider);
    const resp = await POST(new Request("http://localhost/api/classroom", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ question: "Can you give another example?", level: "professional", lessonId: "network-switches", lessonStep: "analogy" }) }));
    expect(resp.status).toBe(200);
    expect((await resp.json()).resources).toEqual(guidedLessonById("network-switches")!.sources);
    expect(provider).toHaveBeenCalledTimes(1);
  });
});
