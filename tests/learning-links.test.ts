// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/learning-links/route";

function request(body: unknown) {
  return new Request("http://localhost/api/learning-links", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
}

afterEach(() => vi.unstubAllGlobals());

describe("live Microsoft Learn link discovery", () => {
  it("sends just the submitted query and includes verified Microsoft video and documentation destinations", async () => {
    const video = {title: "How Kubernetes Works", url: "https://learn.microsoft.com/en-us/shows/azure-videos/how-kubernetes-works", category: "Show"};
    const reference = {title: "Azure Kubernetes Service", url: "https://learn.microsoft.com/en-us/azure/aks/", category: "Documentation"};
    const upstream = vi.fn(async (url:URL) => {
      expect(url.origin + url.pathname).toBe("https://learn.microsoft.com/api/search");
      expect(url.searchParams.get("search")).toBe("Kubernetes");
      return Response.json({results: url.searchParams.get("$filter") === "category eq 'Show'"
        ? [video, {...video, url: "https://attacker.invalid/en-us/shows/fake/video"}]
        : [reference, reference, {...reference, url: "https://learn.microsoft.com/en-us/answers/questions/42/fake"}]});
    });
    vi.stubGlobal("fetch", upstream);
    const response = await POST(request({q: "kubenetes"}));
    expect(response.status).toBe(200);
    expect((await response.json()).resources).toEqual([{title: "Watch: " + video.title, url: video.url}, {title: reference.title, url: reference.url}]);
    expect(upstream).toHaveBeenCalledTimes(2);
  });

  it("declines private document payloads and excessive query sizes before any outbound request", async () => {
    const upstream = vi.fn(); vi.stubGlobal("fetch", upstream);
    for (const body of [{q: "cloud", document: "Personal notes"}, {q: "a".repeat(241)}, {q: "a".repeat(5000)}]) {
      expect((await POST(request(body))).status).toBe(400);
    }
    expect(upstream).not.toHaveBeenCalled();
  });

  it("keeps results from either catalog and reports a total outage", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValueOnce(new Error("video outage")).mockResolvedValueOnce(Response.json({results: []})).mockRejectedValue(new Error("outage")));
    const partial = await POST(request({q: "Azure"}));
    expect(partial.status).toBe(200);
    expect(await partial.json()).toEqual({resources: []});
    expect((await POST(request({q: "Azure"}))).status).toBe(503);
  });
});

it("discards series landing pages and generic hits which miss the requested platform", async () => {
  const upstream = vi.fn(async (url: URL) => Response.json({ results: url.searchParams.get("$filter") === "category eq 'Show'" ? [
    {title: "Linux file permissions", url: "https://learn.microsoft.com/en-us/shows/bash-for-beginners/", category: "Show"},
  ] : [
    { title: "File permissions", description: "Configure file permissions on Windows", url: "https://learn.microsoft.com/en-us/windows/files/", category: "Documentation" },
  ] }));
  vi.stubGlobal("fetch", upstream);
  const response = await POST(request({q: "Linux file permissions"}));
  expect((await response.json()).resources).toEqual([]);
});
