"use client";

import { useEffect, useState } from "react";
import type { ChangeEvent } from "react";
import styles from "./revision.module.css";
import { CourseNotebook } from "./course-notebook";

interface PrivateSource {
  course: string;
  unit: string;
  title: string;
  url: string;
}

const sourceKey = "scholar:revision:source-index";

function parseSources(json: string): PrivateSource[] {
  const input: unknown = JSON.parse(json);
  if (!Array.isArray(input)) throw new Error("Expected a list of documents.");
  return input.map((row: unknown, index) => {
    if (typeof row !== "object" || row === null) throw new Error(`Document ${index + 1} is missing.`);
    const { course, unit, title, url } = row as Partial<PrivateSource>;
    if (typeof course !== "string" || !course.trim() || typeof title !== "string" || !title.trim()
      || typeof unit !== "string" || typeof url !== "string") {
      throw new Error(`Document ${index + 1} needs a course, unit, title, and library link.`);
    }

    let address: URL;
    try {
      address = new URL(url);
    } catch {
      throw new Error(`Document ${index + 1} has an invalid library link.`);
    }
    const fileId = address.searchParams.get("file_id") ?? "";
    if (address.origin !== "https://chatgpt.com" || address.username || address.password
      || address.pathname !== "/library" || address.hash || !/^libfile_[A-Za-z0-9_-]+$/.test(fileId)
      || address.searchParams.get("account_id") !== "personal" || Array.from(address.searchParams).length !== 2) {
      throw new Error(`Document ${index + 1} needs a personal ChatGPT Library file link.`);
    }
    return { course: course.trim(), unit: unit.trim(), title: title.trim(),
      url: `https://chatgpt.com/library?file_id=${fileId}&account_id=personal` };
  });
}

function courseKey(course: string) {
  return course.toUpperCase().match(/\b(CLCS|CTCH)\s*-?\s*(\d{3})\b/)?.slice(1).join("") ?? course.trim().toLowerCase();
}

export function RevisionSources({ course }: { course?: string }) {
  const [sources, setSources] = useState<PrivateSource[]>([]);
  const [showAll, setShowAll] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    try {
      const stored = localStorage.getItem(sourceKey);
      if (stored) setSources(parseSources(stored));
    } catch {
      setMessage("Your saved document index couldn’t be read. Choose the index file to load it again.");
    }
  }, []);

  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    let imported: PrivateSource[];
    try {
      imported = parseSources(await file.text());
      if (!imported.length) throw new Error("The index contains no documents.");
    } catch (error) {
      const reason = error instanceof SyntaxError ? "The file contains invalid JSON." :
        error instanceof Error ? error.message : "Choose a valid JSON index.";
      setMessage(`Import failed. ${reason}`);
      return;
    }
    setSources(imported);
    try {
      localStorage.setItem(sourceKey, JSON.stringify(imported));
      setMessage(`Imported ${imported.length} document links on this browser.`);
    } catch {
      setMessage("Your links are available for this session. Browser storage is unavailable.");
    }
  }

  function clearSources() {
    try {
      localStorage.removeItem(sourceKey);
      setSources([]);
      setMessage("Removed the document links from this browser.");
    } catch {
      setMessage("Your browser couldn’t clear the saved index. Check site storage permissions and try again.");
    }
  }

  const shown = sources.filter(item => showAll || !course || courseKey(item.course) === courseKey(course));
  return (
    <details className={styles.sources}>
      <summary>My documents and course notebook{sources.length ? ` (${sources.length})` : ""}</summary>
      {course && <CourseNotebook key={course} course={course} />}
      <p>Choose your private source index to open the original documents. The index stays in this browser. Opening a document uses your own ChatGPT Library access.</p>
      <label className={styles.fileLabel}>
        Import source index (.json)
        <input type="file" accept=".json,application/json" onChange={importFile} />
      </label>
      <div role="status">{message}</div>
      {sources.length > 0 && <>
        <div className={styles.sourceControls}>
          <label><input type="checkbox" checked={showAll} onChange={e => setShowAll(e.target.checked)} /> Show all courses</label>
          <button type="button" onClick={clearSources}>Remove imported links</button>
        </div>
        {shown.length ? (
          <ul>
            {shown.map((item, index) => (
              <li key={item.url + index}>
                <a href={item.url} target="_blank" rel="noopener noreferrer">{item.title}</a>
                <span>{[item.course, item.unit].filter(Boolean).join(" · ")}</span>
              </li>
            ))}
          </ul>
        ) : <p>No imported documents match {course}. Select “Show all courses” to see the rest.</p>}
      </>}
    </details>
  );
}
