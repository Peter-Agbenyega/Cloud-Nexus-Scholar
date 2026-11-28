import { NextResponse } from "next/server";
import { issueSession, localPage, ownerConfig, privateHeaders, requestOrigin, sameOrigin, secureTransport, sessionCookie, sessionLifetime, usableTransport, verifyOwnerPassword } from "@/lib/classroom-auth";

export const dynamic = "force-dynamic";
const windowMs = 60_000;
let windowStarted = 0;
let attempts = 0;

function redirectToSignIn(request: Request, reason: string, next: string = "/") {
  const url = new URL("/sign-in", requestOrigin(request));
  url.searchParams.set("status", reason);
  if (next !== "/") url.searchParams.set("next", next);
  return new NextResponse(null, { status: 303, headers: { ...privateHeaders, Location: url.pathname + url.search } });
}

export async function POST(request: Request) {
  if (!sameOrigin(request) || !usableTransport(request)) {
    return new Response("Open the classroom and try again.", { status: 403, headers: privateHeaders });
  }
  const config = ownerConfig();
  if (!config) return redirectToSignIn(request, "setup");
  if (Date.now() - windowStarted >= windowMs) {
    windowStarted = Date.now();
    attempts = 0;
  }
  if (attempts >= 15) {
    return new Response("Too many sign-in attempts. Try again in one minute.", {
      status: 429, headers: { ...privateHeaders, "Retry-After": "60" },
    });
  }
  attempts++;
  if (Number(request.headers.get("content-length")) > 4096 || !request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")) {
    return redirectToSignIn(request, "invalid");
  }
  // Cap a streamed request as well as checking the declared length.
  const reader = request.body?.getReader();
  if (!reader) return redirectToSignIn(request, "invalid");
  const decoder = new TextDecoder();
  let content = "", bytes = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 4096) {
        await reader.cancel();
        return redirectToSignIn(request, "invalid");
      }
      content += decoder.decode(value, { stream: true });
    }
    content += decoder.decode();
  } finally { reader.releaseLock(); }

  const form = new URLSearchParams(content);
  const next = localPage(form.get("next"));
  if (!await verifyOwnerPassword(form.get("password") ?? "", config)) return redirectToSignIn(request, "invalid", next);

  attempts = 0;
  const response = new NextResponse(null, { status: 303, headers: { ...privateHeaders, Location: next } });
  response.cookies.set(sessionCookie, await issueSession(config), {
    httpOnly: true, secure: secureTransport(request), sameSite: "strict", path: "/", maxAge: sessionLifetime,
  });
  return response;
}
