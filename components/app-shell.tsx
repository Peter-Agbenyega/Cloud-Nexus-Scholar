"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode } from "react";
import { Breadcrumbs } from "@/components/breadcrumbs";

const tools = [
  ["Course catalog", "/courses"], ["Learning roadmap", "/roadmap"], ["Study planner", "/planner"],
  ["Assignment tracker", "/assignments"], ["Assignment workspace", "/workspace"], ["Writing and notes", "/library"], ["Practice sandbox", "/sandbox"],
  ["Study dashboard", "/study"], ["Resource directory", "/resources"], ["Help", "/help"],
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/" || pathname === "/sign-in") return <>{children}</>;

  return (
    <div className="min-h-screen">
      <a className="sr-only focus:not-sr-only" href="#lesson-content">Skip to content</a>
      <header className="border-b border-border bg-panel">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-7 gap-y-3 px-5 py-4 sm:px-8">
          <Link href="/" className="mr-auto text-lg font-semibold text-text">Cloud Nexus Scholar</Link>
          <nav aria-label="Classroom" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted">
            <Link href="/" className="hover:text-text">Ask the coach</Link>
            <Link href="/revision" aria-current={pathname === "/revision" ? "page" : undefined} className="hover:text-text">Revision library</Link>
            <details key={pathname} className="relative">
              <summary className="cursor-pointer rounded-sm hover:text-text">More tools</summary>
              <div className="absolute right-0 z-40 mt-3 grid w-56 gap-1 rounded-xl border border-border bg-panel p-2 shadow-xl">
                {tools.map(([title, href]) => <Link className="rounded-lg px-3 py-2 hover:bg-panelAlt hover:text-text" aria-current={pathname === href ? "page" : undefined} key={href} href={href}>{title}</Link>)}
                <form action="/api/session/logout" method="post"><button className="w-full rounded-lg px-3 py-2 text-left hover:bg-panelAlt hover:text-text">Sign out</button></form>
              </div>
            </details>
          </nav>
        </div>
      </header>
      <main id="lesson-content" className="mx-auto min-h-[80vh] w-full max-w-7xl px-5 py-6 sm:px-8">
        <div className="mb-5"><Breadcrumbs /></div>
        {children}
      </main>
    </div>
  );
}
