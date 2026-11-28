import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/pipeline/route";
import { ScholarCommandPanel } from "@/components/scholar-command-panel";

const question = "what is kubenetes";
const answer = "Kubernetes keeps apps running across a group of computers.";
const requestBody = { question, courseCode: "CLCS 605", topicTitle: "Unit 1", mode: "full" };

function post(body: unknown) {
  return POST(new Request("http://localhost/api/pipeline", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  }));
}

describe("Quick Help question routing", () => {
  beforeEach(() => {
    vi.stubEnv("OPENAI_API_KEY", "");
    vi.stubEnv("PERPLEXITY_API_KEY", "");
    vi.stubEnv("ANTHROPIC_API_KEY", "test-provider-only");
  });
  afterEach(() => { cleanup(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it("displays the actual completion event for the short question entered in Quick Help", async () => {
    const requests: unknown[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
      if (url === "/api/pipeline") {
        const body = JSON.parse(String(init.body)); requests.push(body);
        return post(body);
      }
      if (url === "https://api.anthropic.com/v1/messages") return Response.json({ content: [{ type: "text", text: answer }] });
      throw new Error("Unexpected request");
    }));
    render(<ScholarCommandPanel placeholder="Ask a question" showCourseSelector={false} />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: question } });
    fireEvent.click(screen.getByRole("button", { name: /Get Full Answer/ }));
    expect(await screen.findByText(answer)).toBeVisible();
    expect(requests).toEqual([{ ...requestBody, mode: "concept" }]);
  });

  it("supports already open tabs sending the old full mode, while rejecting unknown modes", async () => {
    const provider = vi.fn().mockResolvedValue(Response.json({ content: [{type: "text", text: answer}] }));
    vi.stubGlobal("fetch", provider);
    const rejected = await post({ ...requestBody, mode: "unsupported" });
    expect(rejected.status).toBe(400);
    expect(provider).not.toHaveBeenCalled();
    const response = await post(requestBody);
    expect(response.status).toBe(200);
    const events = (await response.text()).split("\n").filter(line => line.startsWith("data: ")).map(line => JSON.parse(line.slice(6)));
    expect(events.at(-1)).toMatchObject({ stage: "complete", type: "result", result: { finalAnswer: answer } });
    expect(provider).toHaveBeenCalledTimes(1);
  });
});
