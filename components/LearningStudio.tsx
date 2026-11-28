"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { StudyDocumentEditor, type StudyDocumentEditorHandle } from "./StudyDocumentEditor";
import { enrichStudyAnswer, offlineStudyAnswer, searchStudyResources, type StudyAnswer } from "@/lib/studio-learning";
import lessons from "@/lib/revision-lessons.json";

type Level = "simple" | "professional";
type Resource = { title: string; url: string };
type Turn = { question: string; answer: StudyAnswer; level: Level; origin: "live" | "library" };
type InputContext = { text: string; lessonId?: string };
type IconName = "coach" | "search" | "send" | "link" | "video" | "add" | "close";

function Icon({ name }: { name: IconName }) {
  const paths: Record<IconName, React.ReactNode> = {
    coach: <><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></>,
    search: <><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></>,
    send: <><path d="M4 12h15m-6-6 6 6-6 6"/></>,
    link: <><path d="m10 13 4-4m-5 1 2-2a4 4 0 0 1 6 6l-2 2m-1-2-2 2a4 4 0 1 1-6-6l2-2"/></>,
    video: <><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3z"/></>,
    add: <path d="M12 5v14M5 12h14"/>,
    close: <path d="m6 6 12 12M18 6 6 18"/>,
  };
  return <svg className="ls-icon" width="18" height="18" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

function InputLocation({ onContext }: { onContext: (value: InputContext) => void }) {
  const params = useSearchParams();
  const applied = useRef<string | null>(null);
  useEffect(() => {
    const location = params.toString();
    if (applied.current === location) return;
    applied.current = location;
    const lesson = lessons.find(item => item.id === params.get("lesson"));
    let text = params.get("q") || params.get("topic") || lesson?.title || "";
    if (params.get("from") === "course") {
      try {
        const fromCourse = sessionStorage.getItem("scholar:studio:prompt");
        if (fromCourse) {
          text = fromCourse;
          sessionStorage.removeItem("scholar:studio:prompt");
        }
      } catch { /* The ordinary question field works without browser storage. */ }
    }
    if (text || lesson) onContext({ text, lessonId: lesson?.id });
  }, [params, onContext]);
  return null;
}

function safeResource(value: string) {
  if (/^\/revision(?:[?#]|$)/.test(value)) return value;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

function ResourceList({ resources, onInsert }: { resources: Resource[]; onInsert: (resource: Resource) => void }) {
  return <ul className="ls-links">{resources.map(({title,url}) => {
    const href = safeResource(url);
    if (!href) return null;
    return <li key={url}>
      <Icon name={/watch|video|playlist|youtube/i.test(title + " " + url) ? "video" : "link"}/>
      <a href={href} target={href.startsWith("/") ? undefined : "_blank"} rel="noopener noreferrer">{title}</a>
      <button type="button" className="ls-insert-link" aria-label={"Insert link to " + title} title="Insert in document" onClick={() => onInsert({title,url:href})}><Icon name="add"/></button>
    </li>;
  })}</ul>;
}

function VideoSearch() {
  return <details className="ls-video-search">
    <summary>Search YouTube for a video</summary>
    <form action="https://www.youtube.com/results" method="get" target="_blank" rel="noopener noreferrer">
      <label>Search terms to send to YouTube<input name="search_query" type="search" placeholder="e.g. Kubernetes for beginners" required maxLength={180}/></label>
      <button type="submit">Open YouTube</button>
    </form>
  </details>;
}

function AnswerBody({ turn, onInsert }: { turn: Turn; onInsert: (resource: Resource) => void }) {
  const { answer } = turn;
  return <>
    <div className="ls-answer-text">{answer.answer.split(/\n\s*\n/).map((text,i) => <p key={i}>{text}</p>)}</div>
    {answer.image && <figure className="ls-picture"><img src={answer.image.url} alt={answer.image.alt} loading="lazy" /></figure>}
    {!answer.image && answer.diagram && <figure className="ls-flow"><figcaption>{answer.diagram.title}</figcaption><ol>{answer.diagram.steps.map((step,i)=><li key={i}>{step}</li>)}</ol></figure>}
    {answer.steps.length > 0 && <details className="ls-steps"><summary>Step by step</summary><ol>{answer.steps.map((step,i) => <li key={i}>{step}</li>)}</ol></details>}
    {answer.practice && <p className="ls-practice"><strong>Try it</strong> {answer.practice}</p>}
    {answer.resources.length > 0 && <section aria-label="Learning links" className="ls-resources"><h3>Learning links</h3><ResourceList resources={answer.resources} onInsert={onInsert}/></section>}
    {!answer.resources.some(link => /watch|video|playlist|youtube/i.test(link.title + " " + link.url)) && <VideoSearch/>}
  </>;
}

function isAnswer(value: unknown): value is StudyAnswer {
  if (!value || typeof value !== "object") return false;
  const data = value as Partial<StudyAnswer>;
  return typeof data.answer === "string" && typeof data.practice === "string" && Array.isArray(data.steps) && data.steps.every(step => typeof step === "string") && Array.isArray(data.resources) && data.resources.every(link => link && typeof link.title === "string" && typeof link.url === "string");
}

export function LearningStudio() {
  const editorRef = useRef<StudyDocumentEditorHandle>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const requestRef = useRef<AbortController | null>(null);
  const resultRef = useRef<HTMLElement>(null);
  const linkRequest = useRef<AbortController | null>(null);
  const [mode,setMode] = useState<"ask" | "search">("ask");
  const [question,setQuestion] = useState("");
  const [lessonId,setLessonId] = useState<string>();
  const [level,setLevel] = useState<Level>("simple");
  const [turns,setTurns] = useState<Turn[]>([]);
  const [selected,setSelected] = useState(-1);
  const [pending,setPending] = useState(false);
  const [error,setError] = useState("");
  const [searched,setSearched] = useState("");
  const [notice,setNotice] = useState("");
  const [webLinks,setWebLinks] = useState<Resource[]>([]);
  const [linkStatus,setLinkStatus] = useState<"idle" | "loading" | "done" | "unavailable">("idle");

  useEffect(() => () => { requestRef.current?.abort(); linkRequest.current?.abort(); }, []);
  const onContext = useCallback(({text,lessonId: id}:InputContext) => {
    requestRef.current?.abort();
    requestRef.current = null;
    linkRequest.current?.abort(); linkRequest.current = null;
    setWebLinks([]); setLinkStatus("idle");
    setPending(false); setQuestion(text); setLessonId(id); setMode("ask");
    setSearchAndConversationEmpty();
  }, []);
  function setSearchAndConversationEmpty() {
    setTurns([]); setSelected(-1); setSearched(""); setError(""); setNotice("");
  }

  const active = turns[selected];
  const matchedLinks = searched ? searchStudyResources(searched) : [];
  const selectedLesson = lessonId ? lessons.find(item => item.id === lessonId) : undefined;
  const searchLength = question.trim().replace(/\s+/g, " ").length;
  const tooLong = mode === "search" ? searchLength > 240 : question.length > 2000;
  const tooShort = mode === "search" && searchLength < 2;

  function insertLink(link: Resource) {
    editorRef.current?.insertLink(link);
    setNotice("Link added to the document.");
  }
  function insertAnswer(turn: Turn) {
    editorRef.current?.appendLesson({ ...turn.answer, question: turn.question });
    setNotice("Explanation added to the document.");
  }
  async function findLinks(text: string) {
    linkRequest.current?.abort();
    const request = new AbortController();
    linkRequest.current = request;
    setSearched(text); setWebLinks([]); setLinkStatus("loading");
    const timeout = window.setTimeout(() => request.abort(), 10000);
    try {
      const response = await fetch("/api/learning-links", {
        method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({q:text}), signal:request.signal,
      });
      if (!response.ok) throw new Error("Search unavailable");
      const reply = await response.json() as {resources?: Resource[]};
      if (!Array.isArray(reply.resources)) throw new Error("Invalid search results");
      const resources = reply.resources.filter(link => link && typeof link.title === "string" && typeof link.url === "string" && safeResource(link.url));
      if (linkRequest.current === request) { setWebLinks(resources); setLinkStatus("done"); }
    } catch { if (linkRequest.current === request) setLinkStatus("unavailable"); }
    finally { window.clearTimeout(timeout); if (linkRequest.current === request) linkRequest.current = null; }
  }

  function switchMode(next: "ask" | "search") {
    setMode(next); setError(""); setNotice(""); inputRef.current?.focus();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = question.trim();
    if (!text || tooLong || tooShort || requestRef.current) return;
    setError(""); setNotice("");
    if (mode === "search") { await findLinks(text); return; }
    await explain(text, level);
  }

  async function explain(text: string, requestedLevel: Level) {
    if (requestRef.current) return;
    setError(""); setNotice(""); setLevel(requestedLevel);
    const controller = new AbortController();
    requestRef.current = controller;
    setPending(true);
    const recent = turns.slice(-3);
    let result: StudyAnswer | null = null;
    let origin: Turn["origin"] = "live";
    let status: number | undefined;
    const timeout = window.setTimeout(() => controller.abort("timeout"), 40000);
    try {
      const response = await fetch("/api/classroom", {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: controller.signal,
        body: JSON.stringify({question:text,level:requestedLevel,lessonId,history:recent.flatMap(turn=>[
          { role:"user",content:turn.question.slice(0,2000) },{ role:"assistant",content:turn.answer.answer.slice(0,2200) },
        ])}),
      });
      status = response.status;
      if (response.ok) {
        const data: unknown = await response.json();
        if (isAnswer(data)) {
          const context = /^(?:why|how so|say more|explain (?:it|that)|give me an example)\b/i.test(text) && active ? active.question + " " + text : text;
          result = enrichStudyAnswer(data,context,lessonId);
        }
      }
    } catch { /* Saved lessons can answer even if the live service is unavailable. */ }
    finally { window.clearTimeout(timeout); }
    if (requestRef.current !== controller || (controller.signal.aborted && controller.signal.reason !== "timeout")) return;
    requestRef.current=null; setPending(false);
    if (!result) {
      result = offlineStudyAnswer(text,requestedLevel,lessonId);
      origin = "library";
    }
    if (!result) {
      const why = status === 429 ? "The live coach has reached its usage limit." : "The live coach is unavailable here.";
      setSelected(-1);
      setError(why + " There’s no saved explanation for this question. Search the learning links or browse the revision library.");
      return;
    }
    const next = [...turns, {question:text,answer:result,level:requestedLevel,origin}].slice(-12);
    setTurns(next); setSelected(next.length-1); setQuestion(previous => previous.trim() === text ? "" : previous);
    requestAnimationFrame(() => resultRef.current?.focus({ preventScroll:true }));
  }

  return <main id="lesson-content" className="learning-studio">
    <h1 className="ls-sr">Learning studio</h1>
    <Suspense fallback={null}><InputLocation onContext={onContext}/></Suspense>
    <StudyDocumentEditor ref={editorRef}>
      <section className="ls-coach" id="coach" aria-label="Study coach and resource search">
        <div className="ls-tools">
          <div className="ls-modes" role="group" aria-label="Coach tool">
            <button type="button" disabled={pending} aria-pressed={mode === "ask"} onClick={() => switchMode("ask")}><Icon name="coach"/>Ask coach</button>
            <button type="button" disabled={pending} aria-pressed={mode === "search"} onClick={() => switchMode("search")}><Icon name="search"/>Find links</button>
          </div>
          {mode === "ask" && <label className="ls-level"><span className="ls-sr">Explanation level</span>
            <select disabled={pending} value={level} onChange={e=>setLevel(e.target.value as Level)}>
              <option value="simple">Explain simply</option><option value="professional">Professional detail</option>
            </select></label>}
        </div>
        {mode === "search" && <p className="ls-search-note">Search your study links and Microsoft Learn. Only the search terms you submit go to Microsoft.</p>}
        <form className="ls-composer" onSubmit={submit}>
          <label className="ls-sr" htmlFor="studio-question">{mode === "search" ? "Search videos and references" : "Your question"}</label>
          <textarea id="studio-question" ref={inputRef} rows={1} maxLength={mode === "search" ? 240 : 2000} placeholder={mode === "search" ? "Search videos and references, e.g. Kubernetes" : turns.length ? "Ask a follow-up or start a new topic…" : "Ask a question, e.g. What is Kubernetes?"}
            value={question} onChange={e=>setQuestion(e.target.value)} disabled={pending}
            onKeyDown={e=>{ if(e.key==="Enter" && !e.shiftKey && !e.nativeEvent.isComposing){ e.preventDefault(); e.currentTarget.form?.requestSubmit(); }}}/>
          <button type="submit" className="ls-submit" disabled={!question.trim() || tooLong || tooShort || pending}>{pending ? "Thinking…" : mode === "search" ? "Search" : "Explain"}<Icon name={mode === "search" ? "search" : "send"}/></button>
        </form>
        {selectedLesson && <div className="ls-context">Using {selectedLesson.course} · {selectedLesson.title}<button type="button" aria-label="Clear lesson context" onClick={()=>setLessonId(undefined)}><Icon name="close"/></button></div>}
        {tooLong && <p className="ls-feedback" role="alert">{mode === "search" ? "Use up to 240 characters of search terms." : "The coach accepts 2,000 characters per question. Keep the full draft in your document and ask about a shorter passage."}</p>}
        {error && <div className="ls-feedback" role="alert">{error} <button type="button" onClick={()=>switchMode("search")}>Find links</button> · <Link href="/revision">Browse lessons</Link></div>}
        {pending && <p className="ls-feedback" role="status">Preparing your explanation…</p>}
        {mode === "search" && searched && <section className="ls-found" aria-label="Search results">
          <h3>Links for “{searched}”</h3>
          {matchedLinks.length > 0 && <><h4>Your study collection</h4><ResourceList resources={matchedLinks} onInsert={insertLink}/></>}
          {webLinks.length > 0 && <><h4>Microsoft Learn search results</h4><ResourceList resources={webLinks} onInsert={insertLink}/></>}
          {linkStatus === "loading" && <p role="status">Searching Microsoft Learn…</p>}
          {linkStatus === "unavailable" && <p role="status">Live Microsoft Learn search is unavailable.</p>}
          {!matchedLinks.length && !webLinks.length && linkStatus !== "loading" && <p>No matching links. Try a shorter topic or <Link href="/revision">browse your lessons</Link>.</p>}
          {![...matchedLinks,...webLinks].some(link => /watch|video|playlist|youtube/i.test(link.title + " " + link.url)) && <VideoSearch/>}
        </section>}
        {mode === "ask" && active && <article className="ls-answer" ref={resultRef} tabIndex={-1} aria-label="Coach answer">
          <div className="ls-answer-bar"><span className="ls-origin">{active.origin === "library" ? "Saved course explanation" : "Live coach"} · {active.level === "simple" ? "Simple" : "Professional"}</span>
            <button type="button" className="ls-hide" aria-label="Hide answer" title="Hide answer" onClick={()=>setSelected(-1)}><Icon name="close"/></button></div>
          <h2>{active.question}</h2>
          <AnswerBody turn={active} onInsert={insertLink}/>
          <div className="ls-answer-footer"><button type="button" className="ls-add-answer" onClick={()=>insertAnswer(active)}><Icon name="add"/>Add answer to document</button>
            <button type="button" className="ls-change-level" disabled={pending} onClick={()=>void explain(active.question, active.level === "simple" ? "professional" : "simple")}>{active.level === "simple" ? "Go deeper" : "Explain more simply"}</button>
            {active.origin === "library" && <span>The live coach is unavailable here.</span>}</div>
        </article>}
        {mode === "ask" && turns.length > 0 && (!active || turns.length > 1) && <div className="ls-history">
          <label>Earlier answers <select value={selected} onChange={e=>setSelected(Number(e.target.value))}>
            {selected < 0 && <option value={-1}>Choose an answer</option>}
            {turns.map((turn,index)=><option value={index} key={index}>{turn.question}</option>)}
          </select></label></div>}
        {notice && <p className="ls-notice" role="status">{notice}</p>}
      </section>
    </StudyDocumentEditor>
  </main>;
}
