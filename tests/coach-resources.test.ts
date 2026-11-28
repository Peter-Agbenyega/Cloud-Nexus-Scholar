// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { enrichCoachResources } from "@/lib/coach-resources";

const answer = { answer: "A complete explanation.", resources: [], steps: [], practice: "Try it." };
const context = {
  question: "Why does the second one matter for our private clinic?",
  history: [{ role: "user", content: "Private details about our rollout and a staff member." }],
};

afterEach(() => vi.unstubAllGlobals());

describe("links attached to a live explanation", () => {
  it("resolves a follow-up to its specific public topic and never sends the original prompts", async () => {
    const upstream = vi.fn(async (url: URL) => {
      expect(url.searchParams.get("search")).toBe("Kubernetes readiness probes");
      return Response.json({results: []});
    });
    vi.stubGlobal("fetch", upstream);
    const result = await enrichCoachResources(answer, context, "Kubernetes readiness probes");
    expect(upstream).toHaveBeenCalledTimes(2);
    expect(result.resources).toContainEqual(expect.objectContaining({url: "https://kubernetes.io/docs/concepts/workloads/pods/probes/"}));
    expect(result.resources).toContainEqual(expect.objectContaining({title: "Search YouTube for videos · Kubernetes readiness probes"}));
    expect(JSON.stringify(result.resources)).not.toContain("private clinic");
  });

  it("retains the known diagram and individual video when the coach elaborates a basic subject", async () => {
    const upstream = vi.fn();
    vi.stubGlobal("fetch", upstream);
    const result = await enrichCoachResources(answer, {question:"what is kubenetes", history:[]}, "Kubernetes container orchestration");
    expect(result.image?.url).toBe("/learning/kubernetes.svg");
    expect(result.resources[0].url).toMatch(/how-kubernetes-works$/);
    expect(upstream).not.toHaveBeenCalled();
  });

  it("keeps search destinations distinct from direct videos when the catalog times out", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Timeout")));
    const result = await enrichCoachResources(answer, context, "Network latency");
    expect(result.answer).toBe(answer.answer);
    expect(result.resources).toContainEqual({title:"Search YouTube for videos · Network latency",url:"https://www.youtube.com/results?search_query=Network+latency"});
    expect(result.resources.some(item => item.title.startsWith("Watch"))).toBe(false);
  });

  it("keeps unknown subjects under learner control and discards private identifiers", async () => {
    const upstream = vi.fn();
    vi.stubGlobal("fetch", upstream);
    const result = await enrichCoachResources(answer, context, "Renaissance poetry");
    expect(result.resources.some(item => item.title.includes("Search YouTube"))).toBe(true);
    const privateCase = await enrichCoachResources(answer, context, "contact@example.test");
    expect(JSON.stringify(privateCase.resources)).not.toContain("example.test");
    expect(upstream).not.toHaveBeenCalled();
  });

  it("uses the new subject for a topic change, retains curated basics and does not reuse old resources", async () => {
    const upstream = vi.fn();
    vi.stubGlobal("fetch", upstream);
    const next = await enrichCoachResources(answer, {...context, history:[{role:"user",content:"What is Kubernetes?"}]}, "DNS");
    expect(next.resources[0].title).toContain("DNS");
    expect(JSON.stringify(next.resources)).not.toContain("ubernetes");
    expect(upstream).not.toHaveBeenCalled();
  });
});
