"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { CoachProvider } from "@/lib/classroom-coach";
import type { GuidedLesson } from "@/lib/guided-lessons";
import { appendGuidedTurn, readGuidedTurns } from "@/lib/guided-tutor-store";
import { conversationHistory, isStudyAnswer } from "@/lib/study-conversation";
import type { StudyConversationTurn } from "@/lib/study-document-store";
import type { StudyAnswer, StudyLevel } from "@/lib/studio-learning";

const names = { openai: "OpenAI", gemini: "Gemini" };
const stepNames: Record<string, string> = { plain: "Plain English", analogy: "Analogy", professional: "Professional", check: "Quick check", complete: "Review" };

type ReadStep = "plain" | "analogy" | "professional";
const quickSteps: { step: ReadStep; label: string }[] = [
  { step: "plain", label: "Explain it simply" },
  { step: "analogy", label: "Show me an analogy" },
  { step: "professional", label: "Use technical terms" },
];

export function GuidedTutor({ lesson, step, onReadStep }: {
  lesson: GuidedLesson;
  step: string;
  onReadStep?: (step: ReadStep) => void;
}) {
  const [providers, setProviders] = useState<CoachProvider[] | null>(null);
  const [provider, setProvider] = useState<CoachProvider>("openai");
  const [mode, setMode] = useState<"page" | StudyLevel>("page");
  const [question, setQuestion] = useState("");
  const [turns, setTurns] = useState<StudyConversationTurn[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [storageError, setStorageError] = useState(false);
  const [statusError, setStatusError] = useState("");
  const [checkConnection, setCheckConnection] = useState(0);
  const active = useRef<AbortController | null>(null);
  const volatileTurns = useRef<StudyConversationTurn[]>([]);

  useEffect(() => {
    try { setTurns(readGuidedTurns(lesson.id)); }
    catch { setStorageError(true); }
    return () => { active.current?.abort(); };
  }, [lesson.id]);

  useEffect(() => {
    const controller = new AbortController();
    setStatusError("");
    setProviders(null);
    async function load() {
      try {
        const r = await fetch("/api/classroom", { cache: "no-store", signal: controller.signal });
        if (r.status === 401) throw new Error("Your classroom session expired. Sign in again to ask the tutor.");
        if (!r.ok) throw new Error("Could not check the tutor connection.");
        const data = await r.json();
        if (!Array.isArray(data.providers)) throw new Error("Could not check the tutor connection.");
        const available: CoachProvider[] = data.providers.filter((id: unknown) => id === "openai" || id === "gemini");
        if (controller.signal.aborted) return;
        setProviders(available);
        if (available.length) setProvider(p => available.includes(p) ? p : available[0]);
      } catch (cause) {
        if (!controller.signal.aborted) {
          setProviders([]);
          setStatusError(cause instanceof Error ? cause.message : "Could not check the tutor connection.");
        }
      }
    }
    void load();
    return () => controller.abort();
  }, [checkConnection]);

  async function ask(event: FormEvent) {
    event.preventDefault();
    const text = question.trim();
    if (!text || !providers?.includes(provider) || active.current) return;
    const level = mode === "page" ? (step === "professional" ? "professional" : "simple") : mode;
    const controller = new AbortController();
    active.current = controller;
    setPending(true);
    setError("");
    let context = turns;
    try { context = [...readGuidedTurns(lesson.id), ...volatileTurns.current]; }
    catch { setStorageError(true); }
    try {
      const r = await fetch("/api/classroom", { method: "POST", cache: "no-store", signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: text, lessonId: lesson.id, lessonStep: step, level, provider, history: conversationHistory(context, text) }),
      });
      const result = await r.json();
      if (!r.ok) throw new Error(result?.error || "The tutor could not finish this answer. Your question is still here.");
      if (!isStudyAnswer(result) || !result.answer.trim()) {
        throw new Error("The tutor returned an incomplete answer. Your question is still here.");
      }
      if (controller.signal.aborted) return;
      const answer: StudyAnswer = { answer: result.answer, steps: result.steps, practice: result.practice, resources: lesson.sources };
      if (result.diagram) answer.diagram = result.diagram;
      const turn = { question: text, answer, level, provider, origin: "live" } as const;
      volatileTurns.current.push(turn);
      try {
        let saved: StudyConversationTurn[] = [];
        while (volatileTurns.current.length) {
          saved = appendGuidedTurn(lesson.id, volatileTurns.current[0]);
          volatileTurns.current.shift();
        }
        setTurns(saved);
        setStorageError(false);
      } catch {
        setTurns([...context, turn]);
        setStorageError(true);
      }
      setQuestion("");
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "The tutor could not answer. Please try again.");
    } finally {
      if (!controller.signal.aborted) { active.current = null; setPending(false); }
    }
  }

  return <div className="gn-coach">
    <p className="gn-meta-label">Current page</p>
    <p className="gn-coach-context">{lesson.title} <span>· {stepNames[step]}</span></p>
    {onReadStep && <div className="gn-coach-shortcuts" role="group" aria-label="From this lesson">
      <p className="gn-meta-label">From this lesson</p>
      {quickSteps.map(item => <button type="button" key={item.step} onClick={() => onReadStep(item.step)}>{item.label}<span aria-hidden="true"> →</span></button>)}
    </div>}
    {turns.length > 0 && <div className="gn-coach-history" aria-label="Page conversation">
      {turns.map((turn, index) => <details key={index} open={index === turns.length - 1}>
        <summary>{turn.question}</summary>
        <div className="gn-coach-reply">
          <p>{turn.answer.answer}</p>
          {!!turn.answer.steps.length && <ol>{turn.answer.steps.map((item, i) => <li key={i}>{item}</li>)}</ol>}
          {turn.answer.diagram && <p><strong>{turn.answer.diagram.title}</strong><br/>{turn.answer.diagram.steps.join(" → ")}</p>}
          {turn.answer.practice && <p><strong>Try it</strong><br/>{turn.answer.practice}</p>}
          <p className="gn-coach-credit">{turn.provider ? names[turn.provider] : "Tutor"} · Page references in Sources</p>
        </div>
      </details>)}
    </div>}
    <form onSubmit={ask}>
      <label htmlFor="gn-question">{turns.length ? "Ask a follow-up" : "Ask about this lesson"}</label>
      <textarea id="gn-question" rows={3} maxLength={8000} value={question} disabled={pending}
        onChange={e => setQuestion(e.target.value)} placeholder="What would happen if…"/>
      <label htmlFor="gn-depth">Explanation</label>
      <select id="gn-depth" value={mode} onChange={e => setMode(e.target.value as typeof mode)}>
        <option value="page">Follow my learning step</option><option value="simple">Plain English</option><option value="professional">Professional detail</option>
      </select>
      {providers && providers.length > 1 && <><label htmlFor="gn-provider">Tutor provider</label><select id="gn-provider" disabled={pending} value={provider} onChange={e => setProvider(e.target.value as CoachProvider)}>
        {providers.map(id => <option key={id} value={id}>{names[id]}</option>)}</select></>}
      <button className="gn-primary" type="submit" disabled={pending || !question.trim() || !providers?.length}>{pending ? "Answering…" : "Ask tutor"}</button>
    </form>
    <div className="gn-coach-state" role="status">
      {providers === null ? "Checking tutor connection…" : providers.length === 0
        ? <>{statusError || "No AI provider is connected. You can still read, take notes and check your understanding."} <button onClick={() => setCheckConnection(n => n + 1)}>Check connection again</button></>
        : pending ? "Waiting for " + names[provider] + "…" : names[provider] + " · sends only when you ask"}
    </div>
    {error && <p className="gn-coach-error" role="alert">{error}</p>}
    {storageError && <p className="gn-coach-error" role="alert">Your conversation could not be read or saved on this device. Copy any answer you want to keep before leaving.</p>}
  </div>;
}
