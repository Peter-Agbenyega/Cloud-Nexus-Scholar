"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ClassroomCoach } from "./ClassroomCoach";

interface Lesson {
  id: string;
  track: string;
  course: string;
  title: string;
  introduction: string;
  question: string;
  answer: string;
}

const tracks = [
  { name: "Cloud Computing Systems", text: "Design, deploy, and run cloud services." },
  { name: "Cybersecurity Technology", text: "Investigate events and protect systems." },
  { name: "Hack The Box", text: "Revisit the skills behind your labs." },
  { name: "Coursera", text: "Put ideas from your courses into practice." },
  { name: "Healthcare & independent study", text: "Connect technical skills to work in healthcare." },
];

export function Classroom({ catalog }: { catalog: Lesson[] }) {
  const [lessonId, setLessonId] = useState(catalog[0]?.id);
  const [reviewed, setReviewed] = useState<string[]>([]);
  const [returning, setReturning] = useState(false);
  const [coachLesson, setCoachLesson] = useState(false);
  const [answerOpen, setAnswerOpen] = useState(false);

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("lesson");
    const explicit = catalog.find(item => item.id === requested);
    if (explicit) {
      setLessonId(explicit.id);
      setCoachLesson(true);
    }
    try {
      const saved = localStorage.getItem("scholar:revision:last");
      const last = catalog.find(item => item.id === saved);
      if (last && !explicit) {
        setLessonId(last.id);
        setReturning(true);
      }
      setReviewed(catalog.filter(item => localStorage.getItem("scholar:revision:reviewed:" + item.id) === "1").map(item => item.id));
    } catch {
      // The classroom can still show the course catalog without browser storage.
    }
  }, [catalog]);

  const lesson = catalog.find(item => item.id === lessonId) ?? catalog[0];
  if (!lesson) return <p>The lesson catalog is unavailable. <Link href="/revision">Open the revision library</Link></p>;

  return (
    <div className="classroom">
      <a className="cr-skip" href="#classroom-lesson">Skip to today’s lesson</a>
      <header className="cr-header">
        <nav className="cr-container cr-nav" aria-label="Classroom navigation">
          <Link href="/" className="cr-brand"><span className="cr-brandmark" aria-hidden="true"><i /><i /></span><span>Cloud Nexus <b>Scholar</b></span></Link>
          <div className="cr-navlinks">
            <a href="#coach">Ask the coach</a>
            <Link href="/revision">Revision library</Link>
            <form method="post" action="/api/session/logout"><button type="submit">Sign out</button></form>
          </div>
        </nav>
      </header>
      <main className="cr-container cr-main">
        <div className="cr-section-line"><span>My classroom</span><span>{reviewed.length} of {catalog.length} lessons reviewed</span></div>
        <section className="cr-hero" aria-labelledby="classroom-lesson">
          <div className="cr-hero-body">
            <p className="cr-kicker"><span className="cr-dot" />{returning ? "Continue learning" : "Start learning"}<span aria-hidden="true">/</span>{lesson.course}</p>
            <h1 id="classroom-lesson">{lesson.title}</h1>
            <p className="cr-introduction">{lesson.introduction}</p>
            <Link className="cr-lesson-button" href={'/revision?lesson=' + encodeURIComponent(lesson.id)}>{returning ? "Continue lesson" : "Open lesson"} <span aria-hidden="true">→</span></Link>
          </div>
          <div className="cr-card-panel">
            <div className="cr-card-stack">
              <section className="cr-recall-card" aria-labelledby="classroom-recall">
                <div className="cr-card-label"><span className="cr-indexcard" aria-hidden="true" /><h2 id="classroom-recall">Quick recall</h2></div>
                <p className="cr-recall-question">{lesson.question}</p>
                {answerOpen && <p id="classroom-recall-answer" className="cr-recall-answer">{lesson.answer}</p>}
                <button type="button" className="cr-reveal" aria-expanded={answerOpen} onClick={() => setAnswerOpen(value => !value)}>{answerOpen ? "Hide answer" : "Reveal answer"} <span aria-hidden="true">{answerOpen ? "−" : "+"}</span></button>
              </section>
            </div>
          </div>
        </section>

        <ClassroomCoach key={lesson.id + String(coachLesson)} lesson={lesson} initiallyUseLesson={coachLesson} />

        <section className="cr-path-section" id="study-paths" aria-labelledby="study-path-heading">
          <div className="cr-title-row"><h2 id="study-path-heading">Your study paths</h2><Link href="/revision" className="cr-text-link">View all lessons <span aria-hidden="true">↗</span></Link></div>
          <div className="cr-paths">
            {tracks.map((track, index) => {
              const items = catalog.filter(item => item.track === track.name);
              const studied = items.filter(item => reviewed.includes(item.id)).length;
              return <Link className="cr-path" key={track.name} href={'/revision?track=' + encodeURIComponent(track.name)}>
                <span className={'cr-path-mark cr-mark-' + index} aria-hidden="true"><i /><i /><i /></span>
                <span className="cr-path-info"><b>{track.name}</b><span>{track.text}</span></span>
                <span className="cr-path-progress">{studied ? studied + "/" + items.length + " reviewed" : items.length + " lessons"}</span>
                <span className="cr-path-arrow" aria-hidden="true">↗</span>
              </Link>;
            })}
          </div>
        </section>
        <section className="cr-tools" aria-label="Study tools">
          <details><summary>Study tools &amp; notes</summary>
            <div>
              <Link href="/library">My notebook</Link>
              <a href="https://docs.google.com/document/u/0/" target="_blank" rel="noopener noreferrer">Open Google Docs ↗</a>
              <Link href="/planner">Study planner</Link>
              <Link href="/sandbox">Defensive practice</Link>
              <Link href="/courses">Course catalog</Link>
              <Link href="/resources">Learning resources</Link>
              <Link href="/assignments">Assignment tracker</Link>
              <Link href="/workspace">Assignment workspace</Link>
            </div>
          </details>
        </section>
      </main>
    </div>
  );
}
