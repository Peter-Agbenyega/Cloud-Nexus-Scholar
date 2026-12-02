"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";

const destinations = [
  ["Guided notebook", "/create"], ["Study documents", "/create?view=documents"], ["Course catalog", "/courses"], ["Revision library", "/revision"],
  ["Learning roadmap", "/roadmap"], ["Study planner", "/planner"], ["Assignment tracker", "/assignments"],
  ["Assignment workspace", "/workspace"], ["Writing and notes", "/library"], ["Practice sandbox", "/sandbox"],
  ["Study dashboard", "/study"], ["Learning resources", "/resources"], ["Help", "/help"],
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const menu = useRef<HTMLDetailsElement>(null);
  const studio = pathname === "/" || pathname === "/create";
  const documentPage = studio || pathname === "/connect/gemini";
  useEffect(() => {
    const element = menu.current;
    if (!element) return;
    element.open = false;
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Node && !element?.contains(event.target)) element?.removeAttribute("open");
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [pathname]);
  if (pathname === "/sign-in") return <>{children}</>;
  return <div className={documentPage ? "scholar-studio-shell" : "min-h-screen"}>
    <a className="scholar-skip" href="#lesson-content">Skip to content</a>
    <header className="scholar-bar">
      <nav aria-label="Classroom navigation" className="scholar-bar-inner">
        <Link href="/create" className="scholar-wordmark">
          <span aria-hidden="true" className="scholar-mark"><i /><i /></span>
          <span>Cloud Nexus <strong>Scholar</strong></span>
        </Link>
        <div className="scholar-nav-end">
          <Link href="/create" aria-current={studio ? "page" : undefined}>Create</Link>
          <Link href="/revision" aria-current={pathname === "/revision" ? "page" : undefined}>Lessons</Link>
          <details ref={menu} onKeyDown={event => {
            if (event.key === "Escape" && menu.current?.open) {
              menu.current.open = false;
              menu.current.querySelector("summary")?.focus();
            }
          }}>
            <summary>Menu <span aria-hidden="true">⌄</span></summary>
            <div className="scholar-menu-items">
              {destinations.map(([label, href]) => <Link key={href} href={href} onClick={() => menu.current?.removeAttribute("open")} aria-current={pathname === href ? "page" : undefined}>{label}</Link>)}
              <form action="/api/session/logout" method="post"><button type="submit">Sign out</button></form>
            </div>
          </details>
        </div>
      </nav>
    </header>
    {documentPage ? children : <main id="lesson-content" className="mx-auto min-h-[80vh] w-full max-w-7xl px-5 py-6 sm:px-8">{children}</main>}
  </div>;
}
