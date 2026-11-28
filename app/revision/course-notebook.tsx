"use client";

import { type FormEvent, useEffect, useState } from "react";
import styles from "./revision.module.css";

function documentLink(input: string) {
  try {
    const url = new URL(input.trim());
    const document = url.pathname.match(/^\/document\/(?:u\/\d+\/)?d\/([a-zA-Z0-9_-]+)(?:\/|$)/);
    return url.origin === "https://docs.google.com" && !url.username && !url.password && document
      ? "https://docs.google.com/document/d/" + document[1] + "/edit"
      : "";
  } catch {
    return "";
  }
}

export function CourseNotebook({ course }: { course: string }) {
  const storageKey = "scholar:revision:google-doc:" + course;
  const [saved, setSaved] = useState("");
  const [draft, setDraft] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    try { setSaved(documentLink(localStorage.getItem(storageKey) || "")); }
    catch { setMessage("Browser storage is unavailable. You can use the link during this visit."); }
  }, [storageKey]);

  function saveLink(event: FormEvent) {
    event.preventDefault();
    const url = documentLink(draft);
    if (!url) { setMessage("Paste a Google Docs document link from its address bar."); return; }
    setSaved(url); setDraft("");
    try { localStorage.setItem(storageKey, url); setMessage("Notebook link saved in this browser."); }
    catch { setMessage("The link is available for this visit. Browser storage is unavailable."); }
  }

  function removeLink() {
    try { localStorage.removeItem(storageKey); setSaved(""); setMessage("Notebook link removed."); }
    catch { setMessage("Your browser couldn’t remove the saved link."); }
  }

  return <div className={styles.notebook}>
    <h3>My {course} notebook</h3>
    {saved ? <div className={styles.sourceControls}>
      <a href={saved} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">Open my Google Doc</a>
      <button type="button" onClick={removeLink}>Remove link</button>
    </div> : <form onSubmit={saveLink}>
      <label htmlFor="course-doc-link">Link a Google Doc to this course</label>
      <div className={styles.notebookFields}>
        <input id="course-doc-link" type="url" placeholder="https://docs.google.com/document/…" required value={draft} onChange={e=>setDraft(e.target.value)} />
        <button type="submit">Save link</button>
        <a href="https://docs.google.com/document/u/0/create" target="_blank" rel="noopener noreferrer">Create a Google Doc</a>
      </div>
      <p>The link stays in this browser. Opening it uses your Google account.</p>
    </form>}
    <div role="status">{message}</div>
  </div>;
}
