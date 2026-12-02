"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { guidedLessonById, guidedLessons, subjects } from "@/lib/guided-lessons";
import { useGuidedNotebook } from "@/hooks/useGuidedNotebook";
import { GuidedTutor } from "./GuidedTutor";

const steps = [
  { id: "plain", label: "Plain English", heading: "In plain English" },
  { id: "analogy", label: "Analogy", heading: "A real-world analogy" },
  { id: "professional", label: "Professional", heading: "Professional explanation" },
  { id: "check", label: "Quick check", heading: "Check your understanding" },
] as const;

function stepName(step: string) {
  return steps.find(item => item.id === step)?.label || "Lesson complete";
}

const icons = {
  notebook: <><path d="M5 4h13a2 2 0 0 1 2 2v13H6a2 2 0 0 1-2-2V5a1 1 0 0 1 1-1Z"/><path d="M8 4v15M12 8h4"/></>,
  page: <><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v5h4M9 12h6M9 16h5"/></>,
  arrow: <path d="M4 12h15m-6-6 6 6-6 6"/>,
  chevron: <path d="m9 6 6 6-6 6"/>,
  external: <><path d="M14 4h6v6m-1-5-8 8"/><path d="M10 5H5v14h14v-5"/></>,
  tutor: <><path d="m11 3 1.7 5.8L18 11l-5.3 1.9L11 19l-1.8-6.1L4 11l5.2-2.2z"/><path d="m19 2 .8 2.3L22 5l-2.2.7L19 8l-.8-2.3L16 5l2.2-.7z"/></>,
  book: <><path d="M3 5q5-1 9 2 4-3 9-2v13q-5-1-9 2-4-3-9-2zM12 7v13"/></>,
  save: <><path d="M5 3h12l3 3v15H4V3z"/><path d="M8 3v6h8V3M8 21v-7h8v7"/></>,
  check: <path d="m5 12 5 5 9-10"/>,
  edit: <><path d="m5 15 10-10 4 4-10 10-5 1zM13 7l4 4"/></>,
  panel: <><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M14 4v16"/></>,
};
function Icon({ name }: { name: keyof typeof icons }) {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">{icons[name]}</svg>;
}

const statusText = {
  loading: "Opening your notebook…",
  unsaved: "Checkpoint not saved",
  saved: "Saved on this device",
  unavailable: "Device storage unavailable · changes aren't saved",
  conflict: "Another tab changed this notebook",
} as const;

function RailTitle({ children, icon }: { children: ReactNode; icon: keyof typeof icons }) {
  return <h2 className="gn-rail-title"><Icon name={icon}/>{children}</h2>;
}

export function GuidedNotebook() {
  const book = useGuidedNotebook();
  const { current, checkpoint, saveStatus, ready, progress } = book;
  const lesson = guidedLessonById(current.lessonId)!;
  const subject = subjects.find(item => item.id === lesson.subjectId)!;
  const pages = guidedLessons.filter(item => item.subjectId === subject.id);
  const video = lesson.sources.find(source => /\bvideo\b/i.test(source.title));
  const record = progress[lesson.id];
  const completed = steps.filter(step => record?.completedSteps.includes(step.id)).length;
  const savedLesson = checkpoint && guidedLessonById(checkpoint.lessonId);
  const reading = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const railButton = useRef<HTMLButtonElement>(null);
  const navigatorButton = useRef<HTMLButtonElement>(null);
  const [navOpen, setNavOpen] = useState(false);
  const [tutorOpen, setTutorOpen] = useState(false);
  const [railTab, setRailTab] = useState<"tutor" | "sources">("tutor");
  const activeStep = steps.find(item => item.id === current.step);
  const selectedOption = record?.selectedOption;
  const answeredCorrectly = selectedOption === lesson.check.correctIndex;

  useEffect(() => {
    const view = window.matchMedia("(min-width: 1080px)");
    const match = () => setTutorOpen(view.matches);
    match();
    view.addEventListener("change", match);
    return () => view.removeEventListener("change", match);
  }, []);

  function focusReading() {
    requestAnimationFrame(() => reading.current?.focus());
  }
  function openPage(id: string) {
    book.openLesson(id);
    setNavOpen(false);
    requestAnimationFrame(() => heading.current?.focus());
  }
  function resumeSaved() {
    if ((saveStatus === "unavailable" || saveStatus === "conflict") &&
      !window.confirm("Opening the saved checkpoint will replace any unsaved changes in this tab. Have you copied anything you want to keep?")) return;
    book.resume();
    focusReading();
  }
  function toggleTutor() {
    if (!tutorOpen) setRailTab("tutor");
    setTutorOpen(!tutorOpen);
    if (!tutorOpen) requestAnimationFrame(() => document.getElementById("guided-rail-title")?.focus());
  }
  function closeTutor() {
    setTutorOpen(false);
    railButton.current?.focus();
  }

  return <main id="lesson-content" className="guided-notebook" data-subject={subject.id}>
    <div className="gn-controls">
      <div className="gn-controls-inner">
        <div className="gn-location"><Icon name="notebook"/><span>My workspace</span><span aria-hidden="true">/</span><strong>Notebooks</strong></div>
        <div className="gn-controls-actions">
          <button type="button" className="gn-mobile-nav" ref={navigatorButton} aria-controls="guided-notebooks" aria-expanded={navOpen} onClick={() => setNavOpen(!navOpen)}><Icon name="book"/>Notebooks</button>
          <Link href="/create?view=documents" className="gn-doc-link" aria-label="Study documents"><Icon name="edit"/><span className="gn-doc-full">Study documents</span><span className="gn-doc-short">Documents</span></Link>
          <button type="button" ref={railButton} aria-expanded={tutorOpen} aria-controls="guided-tutor-panel" onClick={toggleTutor}><Icon name="panel"/>AI Tutor</button>
        </div>
      </div>
    </div>
    <div className="gn-layout" data-tutor={tutorOpen}>
      <aside className="gn-nav" id="guided-notebooks" aria-label="Notebook navigation" data-open={navOpen} onKeyDown={event => {
        if (event.key === "Escape" && navOpen) { setNavOpen(false); navigatorButton.current?.focus(); }
      }}>
        <RailTitle icon="notebook">Notebooks</RailTitle>
        <nav className="gn-subjects" aria-label="Subjects">
          {subjects.map(item => <button key={item.id} type="button" data-subject={item.id} aria-current={item.id === subject.id ? "true" : undefined} disabled={!ready} onClick={() => {
            book.openSubject(item.id);
            setNavOpen(false);
            requestAnimationFrame(() => heading.current?.focus());
          }}><span className="gn-tabmark" aria-hidden="true"/><span>{item.label}</span>{subject.id === item.id && <Icon name="chevron"/>}</button>)}
        </nav>
        <h3 className="gn-nav-label">Pages in {subject.label}</h3>
        <nav className="gn-pages" aria-label="Lesson pages">
          {pages.map(page => <button key={page.id} type="button" aria-current={lesson.id === page.id ? "page" : undefined} disabled={!ready} onClick={() => openPage(page.id)}><Icon name="page"/><span>{page.title}</span></button>)}
        </nav>
        <Link className="gn-library" href="/revision"><Icon name="book"/>Revision library<Icon name="chevron"/></Link>
      </aside>
      <div className="gn-canvas">
        <div className="gn-checkpoint">
          <div className="gn-checkpoint-text">
            <span className="gn-meta-label">{checkpoint && savedLesson ? "Saved checkpoint" : "Your checkpoint"}</span>
            <p>{!ready ? "Opening your notebook…" : checkpoint && savedLesson ? <>{savedLesson.title}<span aria-hidden="true"> · </span>{stepName(checkpoint.step)}</> : "Start a lesson to save your place."}</p>
          </div>
          <button type="button" className="gn-primary" disabled={!ready} onClick={() => {
            if (checkpoint) resumeSaved();
            else { book.openLesson(lesson.id); focusReading(); }
          }}>{checkpoint ? "Resume Learning" : "Start Learning"}<Icon name="arrow"/></button>
        </div>
        {(saveStatus === "unavailable" || saveStatus === "conflict") && <p className="gn-storage-notice" role="alert">Copy any unsaved notes before reopening a checkpoint or leaving this tab.</p>}
        <article aria-labelledby="guided-lesson-title" className="gn-document">
          <header className="gn-lesson-header">
            <p className="gn-breadcrumb"><span className="gn-subject-dot" aria-hidden="true"/>{subject.label}<Icon name="chevron"/>{lesson.section}</p>
            <h1 id="guided-lesson-title" ref={heading} tabIndex={-1}>{lesson.title}</h1>
          </header>
          {lesson.image && <figure className="gn-figure">
            <img src={lesson.image.src} alt={lesson.image.alt} decoding="async"/>
            <figcaption>{lesson.image.caption} <span><a href={lesson.image.sourceUrl} target="_blank" rel="noreferrer">{lesson.image.credit}</a> · <a href={lesson.image.licenseUrl} target="_blank" rel="noreferrer">{lesson.image.license}</a></span></figcaption>
          </figure>}
          <nav className="gn-step-nav" aria-label="Learning steps">
            {steps.map((step, index) => <button key={step.id} type="button" aria-current={current.step === step.id ? "step" : undefined} disabled={!ready} onClick={() => { book.setStep(step.id); focusReading(); }}>
              <span className="gn-step-icon" aria-hidden="true">{record?.completedSteps.includes(step.id) ? <Icon name="check"/> : index + 1}</span>{step.label}
            </button>)}
          </nav>
          <section className="gn-reading" ref={reading} tabIndex={-1} aria-labelledby="guided-step-title">
            <h2 id="guided-step-title">{activeStep?.heading || "Lesson complete"}</h2>
            {(current.step === "plain" || current.step === "analogy" || current.step === "professional") && <>
              <p>{lesson[current.step]}</p>
              <button className="gn-continue" type="button" disabled={!ready} onClick={() => {book.advance(); focusReading();}}>Mark read &amp; continue <Icon name="arrow"/></button>
            </>}
            {current.step === "check" && <>
              <p>{lesson.check.question}</p>
              <div className="gn-options" role="group" aria-label="Answer choices">
                {lesson.check.options.map((option, index) => <button key={option} type="button" disabled={!ready} aria-pressed={selectedOption === index} onClick={() => book.answerCheck(index)}>{option}</button>)}
              </div>
              {selectedOption !== undefined && <p className="gn-feedback" role="status">{answeredCorrectly ? "Correct. " : "Try again. "}{lesson.check.explanation}</p>}
              {answeredCorrectly && <button className="gn-continue" type="button" onClick={() => { book.advance(); focusReading(); }}>Continue to next unread step <Icon name="arrow"/></button>}
            </>}
            {current.step === "complete" && <p>{lesson.check.explanation} You’ve finished the reading and answered the check. You can review any step above.</p>}
          </section>
          <details className="gn-notes" key={lesson.id}>
            <summary><Icon name="edit"/>My lesson notes<Icon name="chevron"/></summary>
            <label htmlFor="guided-note">Notes for {lesson.title}</label>
            <textarea id="guided-note" value={record?.note || ""} disabled={!ready} maxLength={12000} onChange={event => book.setNote(event.target.value)} placeholder="Explain this idea in your own words…" rows={5}/>
          </details>
          {video && <a className="gn-watch" href={video.url} target="_blank" rel="noreferrer"><span aria-hidden="true">▷</span>Watch the lesson video<Icon name="external"/></a>}
          {lesson.related.length > 0 && <section className="gn-related" aria-label="Related lessons">
            <h2>Related lessons</h2>
            <div>{lesson.related.map(id => {const related = guidedLessonById(id); return related && <button key={id} disabled={!ready} type="button" onClick={() => openPage(id)}><Icon name="page"/>{related.title}<Icon name="arrow"/></button>;})}</div>
          </section>}
        </article>
      </div>
      <aside className="gn-tutor-panel" id="guided-tutor-panel" aria-label="AI Tutor and sources" hidden={!tutorOpen} onKeyDown={event => { if (event.key === "Escape") closeTutor(); }}>
        <div className="gn-rail-heading"><h2 id="guided-rail-title" tabIndex={-1}><Icon name="tutor"/>AI Tutor</h2><button type="button" className="gn-close" aria-label="Collapse AI Tutor" onClick={closeTutor}><Icon name="panel"/></button></div>
        <div className="gn-rail-tabs" role="group" aria-label="Tutor panel">
          <button type="button" aria-pressed={railTab === "tutor"} onClick={() => setRailTab("tutor")}>Tutor</button>
          <button type="button" aria-pressed={railTab === "sources"} onClick={() => setRailTab("sources")}>Sources</button>
        </div>
        <div hidden={railTab !== "tutor"}><GuidedTutor key={lesson.id} lesson={lesson} step={current.step} onReadStep={step => {
          book.setStep(step);
          if (!window.matchMedia("(min-width: 1080px)").matches) setTutorOpen(false);
          focusReading();
        }}/></div>
        <section className="gn-sources" hidden={railTab !== "sources"}><h3>Lesson sources</h3>
          <ul>{lesson.sources.map(source => <li key={source.url}><a href={source.url} target="_blank" rel="noreferrer">{source.title}<Icon name="external"/></a></li>)}</ul>
        </section>
      </aside>
    </div>
    <footer className="gn-footer">
      <div className="gn-save-state" role="status"><Icon name={saveStatus === "saved" ? "check" : "save"}/><span>{saveStatus === "unsaved" && !checkpoint ? "No saved checkpoint yet" : statusText[saveStatus]}</span>{saveStatus === "unavailable" && <button type="button" onClick={book.retrySave}>Retry save</button>}{saveStatus === "conflict" && <button type="button" onClick={resumeSaved}>Open saved version</button>}</div>
      <div className="gn-progress"><span>{completed} of 4 steps complete</span><progress max={4} value={completed} aria-label="Current lesson progress"/></div>
    </footer>
  </main>;
}
