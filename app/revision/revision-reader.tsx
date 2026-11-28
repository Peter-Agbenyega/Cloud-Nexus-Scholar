"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { RevisionSources } from "./revision-sources";
import styles from "./revision.module.css";

interface Lesson {
  id: string;
  track: string;
  course: string;
  unit: string;
  title: string;
  source: string;
  explain: string;
  practice: string;
  question: string;
  answer: string;
}

const prefix = "scholar:revision:";
const locationKey = prefix + "last";
const noteKey = (id: string) => prefix + "note:" + id;
const reviewedKey = (id: string) => prefix + "reviewed:" + id;

function Paragraphs({ text }: { text: string }) {
  return <>
    {text.split(/\n\s*\n/).map((paragraph, index) => (
      <p key={index}>{paragraph.split(/(`[^`\n]+`)/g).map((piece, i) =>
        piece.startsWith("`") && piece.endsWith("`")
          ? <code key={i}>{piece.slice(1, -1)}</code>
          : piece
      )}</p>
    ))}
  </>;
}

export function RevisionReader({ lessons }: { lessons: Lesson[] }) {
  const [track, setTrack] = useState("");
  const [course, setCourse] = useState("");
  const [search, setSearch] = useState("");
  const [currentId, setCurrentId] = useState(lessons[0]?.id ?? "");
  const [reviewed, setReviewed] = useState<Set<string>>(new Set());
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [ready, setReady] = useState(false);
  const [storageProblem, setStorageProblem] = useState(false);
  const readerHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const linkedLesson = lessons.find(lesson => lesson.id === params.get("lesson"));
    const linkedTrack = lessons.find(lesson => lesson.track === params.get("track"))?.track;
    if (linkedTrack) setTrack(linkedTrack);
    const target = linkedLesson && (!linkedTrack || linkedLesson.track === linkedTrack) ? linkedLesson : undefined;
    if (target) setCurrentId(target.id);
    try {
      const storedId = localStorage.getItem(locationKey);
      const storedLesson = lessons.find(lesson => lesson.id === storedId);
      if (!target && storedLesson && (!linkedTrack || storedLesson.track === linkedTrack)) setCurrentId(storedLesson.id);
      const savedNotes: Record<string, string> = {};
      const savedReviewed = new Set<string>();
      for (const lesson of lessons) {
        const note = localStorage.getItem(noteKey(lesson.id));
        if (note) savedNotes[lesson.id] = note;
        if (localStorage.getItem(reviewedKey(lesson.id)) === "1") savedReviewed.add(lesson.id);
      }
      setNotes(savedNotes);
      setReviewed(savedReviewed);
    } catch {
      setStorageProblem(true);
    }
    setReady(true);
  }, [lessons]);

  function persist(key: string, value: string) {
    try {
      if (value) localStorage.setItem(key, value);
      else localStorage.removeItem(key);
    } catch {
      setStorageProblem(true);
    }
  }

  const tracks = Array.from(new Set(lessons.map(lesson => lesson.track)));
  const inTrack = lessons.filter(lesson => !track || lesson.track === track);
  const courses = Array.from(new Set(inTrack.map(lesson => lesson.course)));
  const words = search.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const visible = inTrack.filter(lesson => {
    if (course && lesson.course !== course) return false;
    const content = [lesson.title, lesson.course, lesson.unit, lesson.track, lesson.source,
      lesson.explain, lesson.practice, lesson.question, lesson.answer].join(" ").toLowerCase();
    return words.every(word => content.includes(word));
  });
  const current = visible.find(lesson => lesson.id === currentId) ?? visible[0];
  const position = current ? visible.indexOf(current) : -1;

  useEffect(() => {
    if (!ready || !current) return;
    persist(locationKey, current.id);
    const url = new URL(window.location.href);
    url.searchParams.set("lesson", current.id);
    if (track) url.searchParams.set("track", track);
    else url.searchParams.delete("track");
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, "", url);
  }, [ready, current, track]);

  function selectLesson(id: string) {
    setCurrentId(id);
    requestAnimationFrame(() => readerHeading.current?.focus());
  }

  function toggleReviewed(id: string) {
    const updated = new Set(reviewed);
    if (updated.has(id)) updated.delete(id);
    else updated.add(id);
    setReviewed(updated);
    persist(reviewedKey(id), updated.has(id) ? "1" : "");
  }

  function updateNote(id: string, value: string) {
    setNotes(previous => ({ ...previous, [id]: value }));
    persist(noteKey(id), value);
  }

  function resetFilters() {
    setTrack("");
    setCourse("");
    setSearch("");
  }

  return (
    <div className={styles.library}>
      <header className={styles.intro}>
        <div>
          <h1>Revision library</h1>
          <p>Revisit a lesson, try it yourself, then check what you remember.</p>
        </div>
        <div className={styles.progress}>
          <span><strong>{reviewed.size}</strong> of {lessons.length} reviewed</span>
          <progress aria-label="Lessons reviewed" value={reviewed.size} max={lessons.length || 1} />
        </div>
      </header>

      <div role="search" aria-label="Find a lesson" className={styles.filters}>
        <label>Search lessons
          <input type="search" value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Try S3, logon, or Python" />
        </label>
        <label>Study track
          <select value={track} onChange={e => { setTrack(e.target.value); setCourse(""); }}>
            <option value="">All tracks</option>
            {tracks.map(item => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label>Course
          <select value={course} onChange={e => setCourse(e.target.value)}>
            <option value="">All courses</option>
            {courses.map(item => <option key={item}>{item}</option>)}
          </select>
        </label>
      </div>

      <RevisionSources course={current?.course} />

      {storageProblem && <p className={styles.warning} role="status">Your browser couldn’t save your work. Keep a separate copy of notes before closing this page.</p>}

      {current ? (
        <div className={styles.layout}>
          <nav className={styles.index} aria-label="Lesson list">
            <div className={styles.indexLabel} aria-live="polite">
              {visible.length} {visible.length === 1 ? "lesson" : "lessons"}
            </div>
            <div className={styles.list}>
              {visible.map(lesson => (
                <button key={lesson.id} type="button" onClick={() => selectLesson(lesson.id)}
                  aria-current={lesson.id === current.id ? "true" : undefined}>
                  <span className={styles.itemLabel}>{lesson.course} · {lesson.unit}</span>
                  <span>{lesson.title}</span>
                  {reviewed.has(lesson.id) && <span className={styles.reviewedText}>✓ Reviewed</span>}
                </button>
              ))}
            </div>
          </nav>

          <article key={current.id} className={styles.reader} aria-labelledby="revision-title">
            <div className={styles.lessonMeta}>{current.course} · {current.unit}</div>
            <h2 id="revision-title" ref={readerHeading} tabIndex={-1}>{current.title}</h2>
            <div className={styles.prose}><Paragraphs text={current.explain} /></div>
            <section className={styles.practice}>
              <h3>Try it yourself</h3>
              <Paragraphs text={current.practice} />
            </section>
            <section className={styles.recall}>
              <h3>Check your recall</h3>
              <Paragraphs text={current.question} />
              <details>
                <summary>See the answer</summary>
                <div className={styles.answer}><Paragraphs text={current.answer} /></div>
              </details>
            </section>
            <details className={styles.notes}>
              <summary>{notes[current.id] ? "Your saved note" : "Add a study note"}</summary>
              <label htmlFor="lesson-note">Your note for this lesson</label>
              <textarea id="lesson-note" rows={4} value={notes[current.id] ?? ""} disabled={!ready}
                onChange={e => updateNote(current.id, e.target.value)}
                placeholder="What did you try? What would you check next time?" />
              <small>Notes and review progress are saved in this browser.</small>
            </details>
            <p className={styles.source}><b>Study source</b> {current.source}</p>
            <div className={styles.actions}>
              <button className={styles.mark} type="button" disabled={!ready} aria-pressed={reviewed.has(current.id)}
                onClick={() => toggleReviewed(current.id)}>
                {reviewed.has(current.id) ? "✓ Reviewed" : "Mark reviewed"}
              </button>
              <div className={styles.navigation}>
                <Link href={"/?lesson=" + encodeURIComponent(current.id) + "#coach"} className="inline-flex items-center rounded-md px-2 text-sm font-medium underline underline-offset-4">Ask about this lesson</Link>
                <button type="button" disabled={position === 0}
                  onClick={() => selectLesson(visible[position - 1].id)}>Previous</button>
                <button type="button" disabled={position === visible.length - 1}
                  onClick={() => selectLesson(visible[position + 1].id)}>Next lesson</button>
              </div>
            </div>
          </article>
        </div>
      ) : (
        <div className={styles.empty} role="status">
          <h2>No matching lessons</h2>
          <p>Try a shorter search or choose another track.</p>
          <button type="button" onClick={resetFilters}>Clear filters</button>
        </div>
      )}
    </div>
  );
}
