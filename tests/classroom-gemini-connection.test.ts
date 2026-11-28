// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as providers, POST as coach } from "../app/api/classroom/route";
import { GET, DELETE, POST } from "../app/api/classroom/connection/route";
import { connectionLifetime, geminiConnectionKey, geminiCookie, sealGeminiKey } from "../lib/classroom-gemini-connection";

const key = "test-example-model-access-12345678";
const origin = "https://owner.example";
const url = origin + "/api/classroom/connection";
function req(cookie?: string) {
  return new Request(url, { headers: cookie ? { cookie: geminiCookie + "=" + cookie } : {} });
}
function submit(value: string, source = origin) {
  return new Request(url, { method: "POST", headers: { origin: source, "Content-Type": "application/json" }, body: JSON.stringify({ key: value }) });
}

beforeEach(() => {
  vi.stubEnv("SCHOLAR_OWNER_TOKEN_HASH", "1".repeat(64));
  vi.stubEnv("SCHOLAR_SESSION_SECRET", "test-private-signing-config-".repeat(2));
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("owner's private Gemini connection", () => {
  it("seals a browser key and rejects changed, expired or rotated connections", () => {
    const now = Date.now();
    const token = sealGeminiKey(key, now)!;
    expect(token).not.toContain(key);
    expect(sealGeminiKey(key, now)).not.toBe(token);
    expect(geminiConnectionKey(req(token), now)).toBe(key);
    expect(geminiConnectionKey(req(token), now + connectionLifetime * 1000)).toBeNull();
    expect(geminiConnectionKey(req((token[0] === "a" ? "b" : "a") + token.slice(1)), now)).toBeNull();
    vi.stubEnv("SCHOLAR_OWNER_TOKEN_HASH", "2".repeat(64));
    expect(geminiConnectionKey(req(token), now)).toBeNull();
  });

  it("verifies Google model access without generation, sets a scoped cookie and can disconnect", async () => {
    const lookup = vi.fn().mockResolvedValue(Response.json({ supportedGenerationMethods: ["generateContent"] }));
    vi.stubGlobal("fetch", lookup);
    const result = await POST(submit(key));
    expect(result.status).toBe(200);
    const [endpoint, options] = lookup.mock.calls[0];
    expect(endpoint).toMatch(/^https:\/\/generativelanguage.googleapis.com\/v1beta\/models\/[a-z\d.-]+$/);
    expect(options.headers["x-goog-api-key"]).toBe(key);
    const header = result.headers.get("set-cookie")!;
    for (const flag of ["HttpOnly", "Secure", "SameSite=strict", "Path=/api/classroom"]) expect(header.toLowerCase()).toContain(flag.toLowerCase());
    const browser = req(result.cookies.get(geminiCookie)!.value);
    const status = await GET(browser).text();
    expect(status).toContain('"browserConnected":true');
    expect(status + header + await result.text()).not.toContain(key);
    expect(DELETE(new Request(url, { method: "DELETE", headers: { origin } })).headers.get("set-cookie")).toContain("Max-Age=0");
  });

  it("makes a verified browser connection available for the selected coach only", async () => {
    vi.stubEnv("SCHOLAR_GEMINI_API_KEY", "");
    vi.stubEnv("GEMINI_API_KEY", "");
    const response = { candidates: [{ finishReason: "STOP", content: { parts: [{
      text: JSON.stringify({ answer: "Use a test document.", steps: [], practice: "", diagram: null, topic: null }),
    }] } }] };
    const api = vi.fn()
      .mockResolvedValueOnce(Response.json({ supportedGenerationMethods: ["generateContent"] }))
      .mockResolvedValueOnce(Response.json(response));
    vi.stubGlobal("fetch", api);
    const connection = await POST(submit(key));
    const browser = req(connection.cookies.get(geminiCookie)!.value);
    expect((await providers(browser).json()).providers).toContain("gemini");
    expect((await providers(req()).json()).providers).not.toContain("gemini");
    const answer = await coach(new Request(origin + "/api/classroom", {
      method: "POST", headers: { "Content-Type": "application/json", cookie: browser.headers.get("cookie")! },
      body: JSON.stringify({ question: "Teach me about a test document.", level: "simple", provider: "gemini" }),
    }));
    expect(answer.status).toBe(200);
    expect((await answer.json()).provider).toBe("gemini");
    expect(api.mock.calls[1][0]).toMatch(/generativelanguage\.googleapis\.com.+:generateContent$/);
    expect(api.mock.calls[1][1].headers["x-goog-api-key"]).toBe(key);
  });

  it("keeps failed, oversized and cross-origin attempts from modifying the connection", async () => {
    const lookup = vi.fn().mockResolvedValue(Response.json({ error: { message: key } }, { status: 403 }));
    vi.stubGlobal("fetch", lookup);
    expect((await POST(submit(key, "https://another.example"))).status).toBe(403);
    expect((await POST(submit("b".repeat(1300)))).status).toBe(400);
    expect(lookup).not.toHaveBeenCalled();
    const denied = await POST(submit(key));
    expect(denied.status).toBe(422);
    expect(denied.headers.get("set-cookie")).toBeNull();
    expect(await denied.text()).not.toContain(key);
  });
});
