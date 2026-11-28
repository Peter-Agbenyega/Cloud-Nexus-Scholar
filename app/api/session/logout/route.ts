import { NextResponse } from "next/server";
import { privateHeaders, sameOrigin, secureTransport, sessionCookie, usableTransport } from "@/lib/classroom-auth";

export async function POST(request: Request) {
  if (!sameOrigin(request) || !usableTransport(request)) return new Response(null, { status: 403, headers: privateHeaders });
  const response = new NextResponse(null, { status: 303, headers: { ...privateHeaders, Location: "/sign-in", "Clear-Site-Data": '"cache"' } });
  response.cookies.set(sessionCookie, "", {
    httpOnly: true, secure: secureTransport(request), sameSite: "strict", path: "/", maxAge: 0,
  });
  return response;
}
