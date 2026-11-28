import { localPage, ownerConfig, privateHeaders, usableTransport } from "@/lib/classroom-auth";

export const dynamic = "force-dynamic";

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function GET(request: Request) {
  const url = new URL(request.url);
  const next = escapeHtml(localPage(url.searchParams.get("next")));
  const configured = Boolean(ownerConfig());
  const safe = usableTransport(request);
  const status = url.searchParams.get("status");
  const content = !safe
    ? "<p>Open the classroom over HTTPS or on localhost to sign in.</p>"
    : !configured
      ? "<p>The owner needs to finish setting up sign-in on this installation.</p>"
      : `<form method="post" action="/api/session/login">
          <input type="hidden" name="next" value="${next}">
          <input type="text" name="username" value="Classroom owner" autocomplete="username" hidden>
          <label for="password">Owner password</label>
          <input type="password" id="password" name="password" required maxlength="512" autocomplete="current-password" autofocus>
          ${status === "invalid" ? '<p class="error" role="alert">That password did not match. Please try again.</p>' : ""}
          <button type="submit">Open my classroom <span aria-hidden="true">→</span></button>
        </form>`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Owner sign-in · Cloud Nexus Scholar</title>
    <style>
    *{box-sizing:border-box}body{margin:0;min-height:100svh;display:grid;place-items:center;padding:24px;background:#f3f4ee;color:#172d29;font:16px/1.55 "Avenir Next",system-ui,sans-serif}main{width:min(100%,420px);padding:38px 32px 34px;border:1px solid #cfd8ce;border-radius:18px;background:#fffef9;box-shadow:0 12px 55px #153c2c0d}.brand{display:flex;align-items:center;gap:10px;font-size:14px;font-weight:750}.mark{width:24px;height:24px;display:grid;place-items:center;background:#245c49;color:#fff;border-radius:6px;font:700 15px Georgia,serif}h1{font:normal 36px/1.12 Georgia,serif;margin:38px 0 12px;letter-spacing:-.04em}p{margin:12px 0;color:#415149}form{margin-top:24px}label{display:block;font-size:14px;font-weight:650;margin-bottom:7px}input[type=password]{width:100%;font:inherit;padding:11px;border:1px solid #87988c;border-radius:7px;background:white}button{width:100%;margin-top:16px;padding:12px 16px;display:flex;justify-content:space-between;align-items:center;background:#215744;color:white;border:0;border-radius:7px;font:inherit;font-weight:650;cursor:pointer}button:hover{background:#164332}:focus-visible{outline:3px solid #9f6605;outline-offset:2px}.error{color:#943516;font-size:14px}
    </style></head><body><main><div class="brand"><span class="mark" aria-hidden="true">N</span> Cloud Nexus Scholar</div><h1>Owner sign-in</h1>${content}</main></body></html>`;
  return new Response(html, { headers: {
    ...privateHeaders, "Content-Type": "text/html; charset=utf-8", "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY",
    "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  } });
}
