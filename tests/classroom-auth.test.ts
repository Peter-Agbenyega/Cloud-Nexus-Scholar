// @vitest-environment node
import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { issueSession, localPage, sameOrigin, sessionCookie, sessionLifetime, verifyOwnerPassword, verifySession } from "../lib/classroom-auth";
import { middleware } from "../middleware";
import { POST as login } from "../app/api/session/login/route";
import { POST as logout } from "../app/api/session/logout/route";
import { GET as signIn } from "../app/sign-in/route";

const testPass = "a-password-for-automated-tests-only";
const config = { tokenHash: createHash("sha256").update(testPass).digest("hex"), signingKey: "s".repeat(48) };

describe("private classroom", () => {
  it("recognizes only the configured owner and an authentic, current session", async () => {
    expect(await verifyOwnerPassword(testPass, config)).toBe(true);
    expect(await verifyOwnerPassword("incorrect", config)).toBe(false);
    const time = Date.now(), session = await issueSession(config, time);
    expect(await verifySession(session, config, time)).toBe(true);
    expect(await verifySession(session, config, time + sessionLifetime * 1000)).toBe(false);
    expect(await verifySession(session, null, time)).toBe(false);
    expect(await verifySession(session, { ...config, tokenHash: "f".repeat(64) }, time)).toBe(false);
    const parts = session.split(".");
    parts[2] = parts[2].startsWith("A") ? "B" + parts[2].slice(1) : "A" + parts[2].slice(1);
    expect(await verifySession(parts.join("."), config, time)).toBe(false);
  });

  it("keeps return links local and rejects cross-site mutations", () => {
    expect(localPage("/revision?lesson=iam")).toBe("/revision?lesson=iam");
    for (const value of ["//other.example", "https://other.example/", "/x/..//other.example", "/\\other.example", "/api/gpt"]) {
      expect(localPage(value)).toBe("/");
    }
    const request = (origin?: string) => new Request("https://study.example/api/session/login", { method: "POST", headers: origin ? { origin } : {} });
    expect(sameOrigin(request("https://study.example"))).toBe(true);
    expect(sameOrigin(request("https://other.example"))).toBe(false);
    expect(sameOrigin(request())).toBe(false);
    expect(sameOrigin(request("null"))).toBe(false);
  });

  it("locks lesson chunks, legacy APIs and pages before owner setup", async () => {
    vi.stubEnv("SCHOLAR_OWNER_TOKEN_HASH", "");
    vi.stubEnv("SCHOLAR_SESSION_SECRET", "");
    try {
      for (const path of ["/api/classroom", "/api/gpt", "/_next/static/chunks/private-lessons.js"]) {
        const response = await middleware(new NextRequest("https://study.example" + path));
        expect(response.status).toBe(401);
      }
      const response = await middleware(new NextRequest("https://study.example/revision"));
      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe("https://study.example/sign-in?next=%2Frevision");
      const html = await signIn(new Request("https://study.example/sign-in")).text();
      expect(html).toContain("finish setting up");
      expect(html).not.toContain('type="password"');
    } finally { vi.unstubAllEnvs(); }
  });

  it("signs the owner in, protects legacy mutations and clears the cookie on logout", async () => {
    vi.stubEnv("SCHOLAR_OWNER_TOKEN_HASH", config.tokenHash);
    vi.stubEnv("SCHOLAR_SESSION_SECRET", config.signingKey);
    const origin = "https://study.example";
    try {
      const response = await login(new Request(origin + "/api/session/login", {
        method: "POST", headers: { origin }, body: new URLSearchParams({ password: testPass, next: "/revision" }),
      }));
      expect(response.status).toBe(303);
      expect(response.headers.get("location")).toBe("/revision");
      const cookie = response.cookies.get(sessionCookie)?.value;
      expect(await verifySession(cookie, config)).toBe(true);
      expect(response.headers.get("set-cookie")).toMatch(/HttpOnly/i);
      expect(response.headers.get("set-cookie")).toMatch(/Secure/i);
      const headers = { cookie: `${sessionCookie}=${cookie}`, origin };
      expect((await middleware(new NextRequest(origin + "/api/gpt", { method: "POST", headers }))).headers.get("x-middleware-next")).toBe("1");
      expect((await middleware(new NextRequest(origin + "/api/gpt", { method: "POST", headers: { ...headers, origin: "https://untrusted.example" } }))).status).toBe(403);
      const expired = await logout(new Request(origin + "/api/session/logout", { method: "POST", headers }));
      expect(expired.headers.get("set-cookie")).toMatch(/Max-Age=0/i);
    } finally { vi.unstubAllEnvs(); }
  });
});
