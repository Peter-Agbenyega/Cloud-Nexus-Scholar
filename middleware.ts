import { NextRequest, NextResponse } from "next/server";
import { localPage, ownerConfig, privateHeaders, requestOrigin, sameOrigin, sessionCookie, usableTransport, verifySession } from "./lib/classroom-auth";

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const safeRead = request.method === "GET" || request.method === "HEAD";
  if (!safeRead && (!usableTransport(request) || !sameOrigin(request))) {
    return NextResponse.json({ error: "Open the classroom and try again." }, { status: 403, headers: privateHeaders });
  }

  if ((path === "/sign-in" && safeRead) || (path === "/api/session/login" && request.method === "POST")) {
    return NextResponse.next({ headers: privateHeaders });
  }

  const config = ownerConfig();
  if (usableTransport(request) && await verifySession(request.cookies.get(sessionCookie)?.value, config)) {
    return NextResponse.next({ headers: privateHeaders });
  }
  if (path.startsWith("/api/") || path.startsWith("/_next/") || !safeRead) {
    return NextResponse.json({ error: "Sign in to your classroom." }, { status: 401, headers: privateHeaders });
  }

  const signIn = new URL("/sign-in", requestOrigin(request));
  const destination = localPage(path + request.nextUrl.search);
  if (destination !== "/") signIn.searchParams.set("next", destination);
  return NextResponse.redirect(signIn, { status: 307, headers: privateHeaders });
}

// The sign-in form is standalone HTML. Even the app's JS bundles can stay private.
export const config = { matcher: "/:path*" };
