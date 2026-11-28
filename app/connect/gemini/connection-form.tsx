"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";

export function GeminiConnectionForm() {
  const key = useRef<HTMLInputElement>(null);
  const [connected, setConnected] = useState(false);
  const [project, setProject] = useState(false);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const [problem, setProblem] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/classroom/connection", { cache: "no-store", signal: controller.signal }).then(async response => {
      if (!response.ok) return;
      const state = await response.json();
      if (!controller.signal.aborted) {
        setConnected(state.browserConnected === true);
        setProject(state.projectConnected === true);
      }
    }).catch(() => {}).finally(() => { if (!controller.signal.aborted) setReady(true); });
    return () => controller.abort();
  }, []);

  async function save(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (pending || !ready) return;
    const adding = Boolean(event);
    const value = key.current?.value.trim();
    if (adding && !value) return;
    setPending(true); setNotice(""); setProblem("");
    try {
      const response = await fetch("/api/classroom/connection", adding
        ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: value }) }
        : { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) {
        setProblem(response.status === 401 ? "Your classroom session expired. Sign in again, then reconnect." : result.error || "The connection could not be updated.");
        return;
      }
      setConnected(adding);
      setNotice(adding ? "Gemini is ready. Open the classroom and select Gemini in the coach menu." : "The Gemini key for this browser has been removed.");
    } catch { setProblem("The connection could not be updated. Check your connection and try again."); }
    finally {
      if (key.current) key.current.value = "";
      setPending(false);
    }
  }

  return <section className="sc-form" aria-label="Private Gemini connection">
    {connected && <p><strong>Gemini is connected in this browser.</strong></p>}
    {!connected && project && <p><strong>Your classroom already has a Gemini connection.</strong> You can use it now or add your own key for this browser.</p>}
    <form onSubmit={save}>
      <label htmlFor="gemini-key">{connected ? "Replace the Gemini API key" : "Gemini API key"}</label>
      <input id="gemini-key" ref={key} type="password" autoComplete="off" autoCapitalize="none" spellCheck={false} required maxLength={512} disabled={pending}/>
      <button type="submit" disabled={!ready || pending}>{pending ? "Updating connection…" : connected ? "Verify new key" : "Verify and connect"}</button>
    </form>
    {connected && <button type="button" className="sc-remove" disabled={pending} onClick={() => save()}>Disconnect this browser</button>}
    {problem && <p role="alert">{problem}</p>}
    {notice && <p role="status">{notice}</p>}
    {(connected || project) && <Link href="/create">Open my classroom</Link>}
  </section>;
}
