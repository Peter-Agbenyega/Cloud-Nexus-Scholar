"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";

type Level = "simple" | "professional";
interface CoachAnswer {
  answer: string;
  steps: string[];
  practice: string;
  resources: { title: string; url: string }[];
  diagram?: { title: string; steps: string[] };
}
interface Turn { question: string; result: CoachAnswer; level: Level }

function safeResource(url: string) {
  try {
    if (url.startsWith("/revision?")) return url;
    const target = new URL(url);
    return target.protocol === "https:" && !target.username && !target.password ? target.href : null;
  } catch { return null; }
}

function Answer({ turn }: { turn: Turn }) {
  const { result } = turn;
  return <article className="cr-response">
    <header><span>{turn.level === "simple" ? "Simple explanation" : "Professional detail"}</span><h3>{turn.question}</h3></header>
    <div className="cr-answer-text">{result.answer.split(/\n\s*\n/).map((paragraph, i) => <p key={i}>{paragraph}</p>)}</div>
    {result.diagram && result.diagram.steps?.length > 0 && <figure className="cr-diagram">
      <figcaption>{result.diagram.title}</figcaption>
      <ol>{result.diagram.steps.map((step, i) => <li key={i}>{step}</li>)}</ol>
    </figure>}
    {result.steps.length > 0 && <section className="cr-answer-steps"><h4>Step by step</h4><ol>{result.steps.map((step, i) => <li key={i}>{step}</li>)}</ol></section>}
    {result.practice && <div className="cr-practice"><h4>Try it yourself</h4><p>{result.practice}</p></div>}
    {result.resources.length > 0 && <div className="cr-answer-links"><h4>Keep learning</h4><ul>{result.resources.map(({ url, title }, i) => {
      const href = safeResource(url);
      return href ? <li key={i}><a href={href} target={href.startsWith("https:") ? "_blank" : undefined} rel="noopener noreferrer">{title} <span aria-hidden="true">↗</span></a></li> : null;
    })}</ul></div>}
  </article>;
}

export function ClassroomCoach({ lesson, initiallyUseLesson }: {
  lesson: { id: string; title: string };
  initiallyUseLesson: boolean;
}) {
  const [question, setQuestion] = useState("");
  const [level, setLevel] = useState<Level>("simple");
  const [useLesson, setUseLesson] = useState(initiallyUseLesson);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [signInNeeded, setSignInNeeded] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const answerRef = useRef<HTMLDivElement>(null);

  useEffect(() => () => controller.current?.abort(), []);

  async function ask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = question.trim();
    if (!text || controller.current) return;
    const request = new AbortController();
    controller.current = request;
    setPending(true);
    setError("");
    setSignInNeeded(false);
    const history = turns.slice(-3).flatMap(turn => [
      { role: "user", content: turn.question.slice(0, 2500) },
      { role: "assistant", content: [turn.result.answer, turn.result.steps.join("\n"), turn.result.practice].join("\n").slice(0, 2500) },
    ]);
    try {
      const response = await fetch("/api/classroom", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: text, level, lessonId: useLesson ? lesson.id : undefined, history }),
        signal: request.signal,
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        if (response.status === 401) setSignInNeeded(true);
        const message = response.status === 401 ? "Your session has ended. Sign in to ask the coach again." :
          typeof data?.error === "string" ? data.error :
          response.status === 429 ? "The coach has reached a usage limit. Try again later." :
          "The coach couldn’t answer right now. Your lessons and recall cards are still available.";
        throw new Error(message);
      }
      if (typeof data?.answer !== "string" || !Array.isArray(data.steps) || !Array.isArray(data.resources) || typeof data.practice !== "string") {
        throw new Error("The coach returned an incomplete response. Please try again.");
      }
      setTurns(previous => [...previous, { question: text, result: data, level }]);
      setQuestion("");
      requestAnimationFrame(() => answerRef.current?.focus());
    } catch (cause) {
      if (request.signal.aborted) return;
      setError(cause instanceof Error && !(cause instanceof TypeError) ? cause.message : "The classroom couldn’t reach the coach. Check your connection and try again.");
    } finally {
      if (controller.current === request) {
        controller.current = null;
        setPending(false);
      }
    }
  }

  const latest = turns[turns.length - 1];
  return <section id="coach" className="cr-coach" aria-labelledby="coach-heading">
    <div className="cr-coach-heading"><div className="cr-coach-icon" aria-hidden="true"><i /><i /><i /><i /></div><div><h2 id="coach-heading">Ask your coach</h2><p>Choose a level and bring a question of your own.</p></div></div>
    <form onSubmit={ask}>
      <fieldset className="cr-levels" disabled={pending}>
        <legend className="cr-screen-reader">Explanation level</legend>
        {(["simple", "professional"] as const).map(value =>
          <label key={value}><input type="radio" name="coach-level" value={value} checked={level === value} onChange={() => setLevel(value)} /><span>{value === "simple" ? "Explain simply" : "Professional detail"}</span></label>
        )}
      </fieldset>
      <label htmlFor="coach-question" className="cr-screen-reader">{latest ? "Your follow-up question" : "Your question"}</label>
      <textarea id="coach-question" rows={2} maxLength={2000} value={question} disabled={pending} onChange={event => setQuestion(event.target.value)} placeholder={latest ? "Ask a follow-up question…" : "How does a cloud app decide who can open a file?"} />
      <div className="cr-coach-controls">
        <label className="cr-use-lesson"><input type="checkbox" checked={useLesson} disabled={pending} onChange={event => setUseLesson(event.target.checked)} />Use the lesson above</label>
        <button className="cr-ask-button" disabled={pending || !question.trim()}>{pending ? "Thinking…" : latest ? "Ask follow-up" : "Ask coach"} <span aria-hidden="true">↗</span></button>
      </div>
    </form>
    {pending && <p role="status" className="cr-status">Preparing your explanation…</p>}
    {error && <p role="alert" className="cr-error">{error} {signInNeeded && <a href="/sign-in">Sign in</a>}</p>}
    {latest && <div className="cr-results" ref={answerRef} tabIndex={-1} aria-label="Coach’s response">
      <Answer turn={latest} />
      {turns.length > 1 && <details className="cr-older"><summary>Earlier questions ({turns.length - 1})</summary>
        {turns.slice(0, -1).map((turn, i) => <Answer key={i} turn={turn} />)}
      </details>}
      <button type="button" className="cr-reset" disabled={pending} onClick={() => { setTurns([]); setQuestion(""); setError(""); document.getElementById("coach-question")?.focus(); }}>Start a new conversation</button>
    </div>}
  </section>;
}
