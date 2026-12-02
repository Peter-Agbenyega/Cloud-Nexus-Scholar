import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GuidedNotebook } from "@/components/GuidedNotebook";
import { guidedLessonById } from "@/lib/guided-lessons";
import { appendGuidedTurn, readGuidedTurns } from "@/lib/guided-tutor-store";

const switchPage = guidedLessonById("network-switches")!;
const success = (answer: string) => ({ answer, steps: [], resources: [], practice: "" });

function tutorApi(providers: string[], onAsk: (request: RequestInit) => Promise<Response>) {
  const requests: RequestInit[] = [];
  vi.stubGlobal("fetch", vi.fn(async (_url: string, request: RequestInit) => {
    if (request.method !== "POST") return Response.json({ providers });
    requests.push(request);
    return onAsk(request);
  }));
  return requests;
}
function ask(text: string) {
  fireEvent.change(screen.getByRole("textbox", { name: /ask (about this lesson|a follow-up)/i }), { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: "Ask tutor" }));
}

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("discards a response delivered after a learner has opened a different lesson", async () => {
  let deliver!: (response: Response) => void;
  const pending = new Promise<Response>(resolve => { deliver = resolve; });
  const posts = tutorApi(["openai"], () => pending);
  render(<GuidedNotebook />);
  await screen.findByText(/OpenAI · sends only when you ask/);
  ask("Synthetic question about port 7");
  expect(posts).toHaveLength(1);
  const waiting = posts[0];
  expect(JSON.parse(String(waiting.body)).lessonId).toBe("network-switches");
  fireEvent.click(within(screen.getByRole("region", { name: "Related lessons" })).getByRole("button", { name: "Reading MAC Addresses" }));
  expect(waiting.signal?.aborted).toBe(true);
  await act(async () => { deliver(Response.json(success("Delayed switch answer"))); });
  expect(screen.queryByText("Delayed switch answer")).toBeNull();
  expect(screen.getByRole("textbox", { name: "Ask about this lesson" })).toHaveValue("");
  expect(readGuidedTurns("mac-addresses")).toEqual([]);
  expect(readGuidedTurns("network-switches")).toEqual([]);
});

it("keeps a failed follow-up, its prior turns and the page context for an explicit retry", async () => {
  appendGuidedTurn("network-switches", {
    question: "Which port?", answer: success("Use the known printer port."), level: "simple", origin: "live", provider: "openai",
  });
  let attempts = 0;
  const posts = tutorApi(["openai"], async () => {
    attempts++;
    return attempts === 1
      ? Response.json({ error: "The provider is temporarily unavailable." }, { status: 503 })
      : Response.json(success("Synthetic follow-up answer"));
  });
  render(<GuidedNotebook />);
  await screen.findByText(/OpenAI · sends only when you ask/);
  fireEvent.click(screen.getByRole("button", { name: /Use technical terms/ }));
  ask("Why did it use that port?");
  expect(await screen.findByRole("alert")).toHaveTextContent("temporarily unavailable");
  expect(screen.getByLabelText("Ask a follow-up")).toHaveValue("Why did it use that port?");
  expect(screen.getByText("Use the known printer port.")).toBeVisible();
  expect(readGuidedTurns("network-switches")).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "Ask tutor" }));
  expect(await screen.findByText("Synthetic follow-up answer")).toBeVisible();
  expect(posts).toHaveLength(2);
  const payloads = posts.map(request => JSON.parse(String(request.body)));
  expect(payloads[1]).toEqual(payloads[0]);
  expect(payloads[1]).toMatchObject({ lessonId: switchPage.id, lessonStep: "professional", level: "professional", question: "Why did it use that port?" });
  expect(payloads[1].history).toEqual([
    { role: "user", content: "Which port?" }, { role: "assistant", content: expect.stringContaining("Use the known printer port.") },
  ]);
  expect(readGuidedTurns("network-switches")).toHaveLength(2);
});

it("opens real authored explanations offline with zero provider requests", async () => {
  const posts = tutorApi([], async () => { throw new Error("Unexpected provider call"); });
  render(<GuidedNotebook />);
  await screen.findByText(/No AI provider is connected/);
  for (const [label, content] of [
    [/Show me an analogy/, switchPage.analogy], [/Use technical terms/, switchPage.professional], [/Explain it simply/, switchPage.plain],
  ] as const) {
    fireEvent.click(screen.getByRole("button", { name: label }));
    expect(screen.getByText(content)).toBeVisible();
  }
  ask("Synthetic disconnected question");
  expect(screen.getByRole("button", { name: "Ask tutor" })).toBeDisabled();
  expect(posts).toHaveLength(0);
  expect(readGuidedTurns("network-switches")).toEqual([]);
});

it("keeps a volatile answer visible through a storage error and saves it alongside the next successful follow-up", async () => {
  const posts = tutorApi(["openai"], async request => Response.json(success("Answer to " + JSON.parse(String(request.body)).question)));
  render(<GuidedNotebook />);
  await screen.findByText(/OpenAI · sends only when you ask/);
  const writer = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new DOMException("Full", "QuotaExceededError"); });
  ask("First question");
  expect(await screen.findByText("Answer to First question")).toBeVisible();
  expect(screen.getByRole("alert")).toHaveTextContent("could not be read or saved");
  expect(readGuidedTurns("network-switches")).toEqual([]);
  writer.mockRestore();
  ask("Next question");
  expect(await screen.findByText("Answer to Next question")).toBeVisible();
  expect(JSON.parse(String(posts[1].body)).history).toHaveLength(2);
  expect(screen.queryByRole("alert")).toBeNull();
  expect(readGuidedTurns("network-switches").map(turn => turn.question)).toEqual(["First question", "Next question"]);
});
