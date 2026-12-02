"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import type { ClipboardEvent, FormEvent, ReactNode } from "react";
import { exportStudyDocument, lessonMarkup, maxImageBytes, safeStudyHtml, studyImage, studyLink } from "@/lib/study-document-markup";
import type { StudyLessonContent } from "@/lib/study-document-markup";
import { openStudyStore } from "@/lib/study-document-store";
import type { StudyDocumentRecord, StudyStore, StudyConversationTurn } from "@/lib/study-document-store";
import "@/app/study-editor.css";

export type { StudyLessonContent };
export type StudyTopic = { key: string; title: string; question: string; explicitQuestion: boolean };
export interface StudyDocumentEditorHandle {
  openTopic: (topic: StudyTopic | null) => void;
  saveConversation: (documentId: string, turns: StudyConversationTurn[]) => void;
  appendLesson: (lesson: StudyLessonContent) => void;
  insertLink: (link: {title: string; url: string}) => void;
}

type Panel = "link" | "image" | null;
const activeKey = "scholar:studio:active-document";
const defaultTitle = "Untitled document";

function newDocument(): StudyDocumentRecord {
  return { id: crypto.randomUUID(), title: defaultTitle, html: "", updated: Date.now(), revision: "" };
}

function fileData(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(Error("This image could not be read."));
    reader.readAsDataURL(file);
  });
}

export const StudyDocumentEditor = forwardRef<StudyDocumentEditorHandle, {
  children?: ReactNode;
  onDocumentChange?: (document: StudyDocumentRecord, suggestedQuestion?: string) => void;
  onChooseDocument?: () => void;
}>(
  function StudyDocumentEditor({children, onDocumentChange, onChooseDocument}, ref) {
    const paper = useRef<HTMLDivElement>(null);
    const menu = useRef<HTMLDetailsElement>(null);
    const range = useRef<Range | null>(null);
    const editingLink = useRef<HTMLAnchorElement | null>(null);
    const store = useRef<StudyStore | null>(null);
    const notes = useRef(new Map<string, StudyDocumentRecord>());
    const pending = useRef(new Map<string, StudyDocumentRecord>());
    const active = useRef("");
    const initialTopic = useRef<StudyTopic | null>(null);
    const unsaved = useRef(new Set<string>());
    const saving = useRef(false);
    const beforeReady = useRef<(() => void)[]>([]);
    const mounted = useRef(false);
    const [choices, setChoices] = useState<StudyDocumentRecord[]>([]);
    const [title, setTitle] = useState("");
    const [ready, setReady] = useState(false);
    const [saveStatus, setSaveStatus] = useState("Opening documents…");
    const [message, setMessage] = useState("");
    const [panel, setPanel] = useState<Panel>(null);
    const [url, setUrl] = useState("");
    const [caption, setCaption] = useState("");
    const [file, setFile] = useState<File | null>(null);
    const [imageBusy, setImageBusy] = useState(false);
    const [format, setFormat] = useState("p");

    function listDocuments() {
      setChoices(Array.from(notes.current.values()).sort((a,b) => b.updated-a.updated));
    }

    function selectDocument(record: StudyDocumentRecord, suggestedQuestion?: string) {
      if (!paper.current) return;
      active.current = record.id;
      onDocumentChange?.(record, suggestedQuestion);
      paper.current.innerHTML = safeStudyHtml(record.html);
      setTitle(record.title); setFormat("p"); setPanel(null); setMessage("");
      range.current = null; editingLink.current = null;
      if (menu.current) menu.current.open = false;
      try { localStorage.setItem(activeKey, record.id); } catch { /* Optional last-open pointer. */ }
      setSaveStatus(!store.current ? "Session only · export to keep a copy" : unsaved.current.has(record.id)
        ? "Unsaved changes" : record.revision ? "Saved on this device" : "New document");
    }

    function selectTopic(topic: StudyTopic) {
      const matches = Array.from(notes.current.values()).filter(doc => doc.topicKey === topic.key);
      const current = matches.find(doc => doc.id === active.current) || matches.sort((a,b) => b.updated-a.updated)[0];
      const record = current || { ...newDocument(), topicKey: topic.key, title: topic.title.slice(0,160) || defaultTitle };
      notes.current.set(record.id, record);
      selectDocument(record, topic.explicitQuestion || !record.conversation?.length ? topic.question : "");
      if (!current) persist({});
    }

    function chooseDocument(record: StudyDocumentRecord) {
      selectDocument(record);
      onChooseDocument?.();
    }

    async function drainWrites() {
      if (saving.current || !store.current) return;
      saving.current = true;
      try {
        while (pending.current.size) {
          const [id, snapshot] = pending.current.entries().next().value!;
          pending.current.delete(id);
          const currentStore = store.current;
          if (!currentStore) break;
          const baseRevision = notes.current.get(id)?.revision || null;
          let saved: StudyDocumentRecord;
          try {
            saved = await currentStore.save({...snapshot, title: snapshot.title.trim() || defaultTitle}, baseRevision);
          } catch {
            if (mounted.current && active.current === id) setSaveStatus("Couldn’t save on this device · export a copy");
            continue;
          }
          const latest = pending.current.get(id);
          if (!latest || saved.id !== id) unsaved.current.delete(id);
          if (latest) unsaved.current.add(saved.id);
          if (saved.id !== id) {
            notes.current.delete(id); pending.current.delete(id);
            void currentStore.list().then(records => {
              const original = records.find(item => item.id === id);
              if (original && !notes.current.has(id)) {
                notes.current.set(id, original);
                if (mounted.current) listDocuments();
              }
            }).catch(() => { /* A saved conflict copy can always be reopened. */ });
            if (active.current === id) {
              active.current = saved.id;
              if (mounted.current) onDocumentChange?.({...saved, conversation:(latest || saved).conversation});
              if (mounted.current) { setTitle(saved.title); setMessage("Another tab edited this document. Your changes were saved in a separate copy."); }
              try { localStorage.setItem(activeKey, saved.id); } catch { /* Optional last-open pointer. */ }
            }
          }
          const next = latest ? {...latest, id: saved.id, title: saved.id !== id ? saved.title : latest.title, revision: saved.revision} : saved;
          notes.current.set(next.id, next);
          if (latest) pending.current.set(next.id, next);
          if (mounted.current) {
            listDocuments();
            if (active.current === saved.id && !latest) setSaveStatus("Saved on this device");
          }
        }
      } catch {
        if (mounted.current) setSaveStatus("Couldn’t save on this device · export a copy");
      } finally { saving.current = false; }
    }

    function persist(fields: Partial<Pick<StudyDocumentRecord,"title"|"html"|"conversation">>) {
      const previous = notes.current.get(active.current);
      if (!previous) return;
      const next = {...previous,...fields,updated:Date.now()};
      notes.current.set(next.id,next); unsaved.current.add(next.id); listDocuments();
      if (!store.current) { setSaveStatus("Session only · export to keep a copy"); return; }
      pending.current.set(next.id,next);
      setSaveStatus("Saving…");
      void drainWrites();
    }

    function bodyChanged() {
      if (paper.current) persist({html:safeStudyHtml(paper.current.innerHTML)});
      rememberSelection();
    }

    useEffect(() => {
      let cancelled = false;
      mounted.current = true;
      async function load() {
        let documents: StudyDocumentRecord[] = [];
        try {
          const handle = await openStudyStore();
          documents = await handle.list();
          if (cancelled) return;
          store.current = handle;
        } catch { if (!cancelled) store.current = null; }
        if (cancelled) return;
        let last = "";
        try { last = localStorage.getItem(activeKey) || ""; } catch { /* Optional last-open pointer. */ }
        notes.current = new Map(documents.map(item => [item.id,item]));
        if (initialTopic.current) {
          selectTopic(initialTopic.current);
        } else {
          const first = documents.find(item => item.id === last) || documents.sort((a,b)=>b.updated-a.updated)[0] || newDocument();
          notes.current.set(first.id,first);
          selectDocument(first);
        }
        listDocuments(); setReady(true);
        beforeReady.current.splice(0).forEach(run => run());
      }
      function warnIfUnsaved(event: BeforeUnloadEvent) {
        if (unsaved.current.size) event.preventDefault();
      }
      window.addEventListener("beforeunload", warnIfUnsaved);
      void load();
      return () => {
        cancelled = true;
        mounted.current = false;
        window.removeEventListener("beforeunload", warnIfUnsaved);
      };
    }, []);

    function rememberSelection() {
      const selection = window.getSelection();
      if (!paper.current || !selection?.rangeCount) return;
      const current = selection.getRangeAt(0);
      if (!paper.current.contains(current.commonAncestorContainer)) return;
      range.current = current.cloneRange();
      const node = current.startContainer;
      const element = node instanceof Element ? node : node.parentElement;
      setFormat(element?.closest("h2,h3")?.tagName.toLowerCase() || "p");
    }

    function editingRange(atEnd = false) {
      const editor = paper.current!;
      let selected = range.current;
      if (atEnd || !selected || !editor.contains(selected.commonAncestorContainer)) {
        selected = document.createRange(); selected.selectNodeContents(editor); selected.collapse(false);
      }
      editor.focus({preventScroll:true});
      const selection = window.getSelection();
      selection?.removeAllRanges(); selection?.addRange(selected);
      return selected;
    }

    function insertHtml(markup: string, atEnd = false) {
      const selected = editingRange(atEnd);
      // Native editing commands preserve the browser's undo history where implemented.
      if (!document.execCommand?.("insertHTML", false, markup)) {
        const fragment = selected.createContextualFragment(markup);
        const last = fragment.lastChild;
        selected.deleteContents(); selected.insertNode(fragment);
        if (last) { selected.setStartAfter(last); selected.collapse(true); }
        window.getSelection()?.removeAllRanges(); window.getSelection()?.addRange(selected);
      }
      bodyChanged();
    }

    function addLesson(lesson: StudyLessonContent) {
      if (!active.current) { beforeReady.current.push(() => addLesson(lesson)); return; }
      const markup = lessonMarkup(lesson);
      const current = notes.current.get(active.current);
      if (current && current.title === defaultTitle && !paper.current?.textContent?.trim() && !paper.current?.querySelector("img")) {
        const newTitle = lesson.question.trim().slice(0,160) || defaultTitle; setTitle(newTitle); persist({title:newTitle});
      }
      insertHtml(markup + "<p><br></p>", true);
      setMessage("Lesson added to your document.");
      paper.current?.lastElementChild?.previousElementSibling?.scrollIntoView?.({block:"nearest"});
    }

    function addLink(link: {title:string;url:string}) {
      if (!active.current) { beforeReady.current.push(() => addLink(link)); return; }
      const href = studyLink(link.url);
      if (!href) { setMessage("Enter a web link that starts with https:// or http://."); return; }
      const anchor = document.createElement("a");
      anchor.textContent = link.title.trim() || href;
      anchor.setAttribute("href",href); anchor.target="_blank"; anchor.rel="noopener noreferrer";
      insertHtml(anchor.outerHTML);
      setMessage("Link inserted.");
    }

    useImperativeHandle(ref, () => ({
      openTopic(topic) {
        initialTopic.current = topic;
        if (topic && active.current) selectTopic(topic);
      },
      appendLesson: addLesson,
      insertLink: addLink,
      saveConversation(id, turns) {
        if (active.current !== id) return;
        const current = notes.current.get(id);
        if (turns.length === 1 && current?.title === defaultTitle && !current.html) {
          const name = turns[0].question.trim().slice(0,160);
          setTitle(name);
          persist({title: name, conversation: turns});
        } else {
          persist({conversation: turns});
        }
      },
    }));

    function toolbarCommand(command: string, argument?: string) {
      if (!ready) return;
      editingRange();
      if (!document.execCommand?.(command, false, argument)) { setMessage("Your browser couldn’t apply this format to the selection."); return; }
      bodyChanged();
    }

    function showLink(anchor?: HTMLAnchorElement) {
      if (!ready) return;
      rememberSelection();
      const node = range.current?.startContainer;
      const element = node instanceof Element ? node : node?.parentElement;
      const existing = anchor || element?.closest("a") || null;
      editingLink.current = existing instanceof HTMLAnchorElement && paper.current?.contains(existing) ? existing : null;
      setCaption(editingLink.current?.textContent ?? range.current?.toString() ?? "");
      setUrl(editingLink.current?.getAttribute("href") ?? "");
      setMessage(""); setPanel("link");
    }

    function submitLink(event: FormEvent) {
      event.preventDefault();
      if (!studyLink(url)) { setMessage("Enter a web link that starts with https:// or http://."); return; }
      if (editingLink.current && paper.current?.contains(editingLink.current)) {
        const target = document.createRange(); target.selectNode(editingLink.current); range.current = target;
      }
      addLink({title:caption,url}); setPanel(null); editingLink.current=null;
    }

    async function addImage(event: FormEvent) {
      event.preventDefault();
      if (!file || !caption.trim()) { setMessage("Choose an image and write a short description."); return; }
      if (file.size > maxImageBytes || !["image/png","image/jpeg","image/webp"].includes(file.type)) {
        setMessage("Choose a PNG, JPEG, or WebP image up to 1.5 MB."); return;
      }
      const originalId = active.current;
      setImageBusy(true);
      try {
        const source = await fileData(file);
        if (active.current !== originalId || !mounted.current) return;
        if (!studyImage(source)) throw Error("This file doesn’t contain a supported image.");
        const image = document.createElement("img"); image.src=source; image.alt=caption.trim().slice(0,350);
        insertHtml("<figure>" + image.outerHTML + "</figure><p><br></p>"); setPanel(null); setMessage("Image inserted.");
      } catch (error) { setMessage(error instanceof Error ? error.message : "The image couldn’t be inserted."); }
      finally { if (mounted.current) setImageBusy(false); }
    }

    function paste(event: ClipboardEvent<HTMLDivElement>) {
      event.preventDefault(); rememberSelection();
      const data = event.clipboardData; const rich = data.getData("text/html");
      if (rich.length > 2_200_000) { setMessage("This selection is too large. Paste a smaller section or insert the image separately."); return; }
      if (rich) { insertHtml(safeStudyHtml(rich)); return; }
      const plain = data.getData("text/plain");
      if (plain) {
        if (plain.length > 150000) { setMessage("Paste up to 150,000 characters at a time."); return; }
        const html = plain.split(/\r?\n/).map(line => { const p=document.createElement("p"); p.textContent=line; return p.outerHTML; }).join("");
        insertHtml(html);
      } else if (data.files.length) { setFile(data.files[0]); setCaption(""); setMessage(""); setPanel("image"); }
    }

    function download() {
      const current = notes.current.get(active.current);
      if (!current || !paper.current) return;
      const output = exportStudyDocument(current.title, paper.current.innerHTML);
      const blobUrl = URL.createObjectURL(new Blob([output], {type:"text/html;charset=utf-8"}));
      const link=document.createElement("a"); link.href=blobUrl;
      link.download=(current.title.trim().replace(/[^\p{L}\p{N}._ -]/gu, "").slice(0,90) || "Study document") + ".html";
      document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
      if (menu.current) menu.current.open = false;
    }

    return <section className="scholar-doc" aria-label="Study document">
      <div className="sd-filebar">
        <details ref={menu} className="sd-files">
          <summary aria-label="Open document menu"><span aria-hidden="true">▤</span> Documents <span aria-hidden="true">⌄</span></summary>
          <div className="sd-filemenu">
            <button type="button" disabled={!ready} onClick={() => { const doc=newDocument(); notes.current.set(doc.id,doc); listDocuments(); chooseDocument(doc); persist({}); }}>New document</button>
            <button type="button" disabled={!ready} onClick={download}>Download HTML copy</button>
            <div className="sd-filelist" aria-label="Saved documents">{choices.map(doc =>
              <button key={doc.id} type="button" aria-current={doc.id===active.current ? "true":undefined} onClick={()=>chooseDocument(doc)}>{doc.title || defaultTitle}</button>)}</div>
          </div>
        </details>
        <span className="sd-save" role="status">{saveStatus}</span>
      </div>
      {children}
      <div className="sd-sheet">
        <div className="sd-toolbar" role="group" aria-label="Text formatting">
          <select aria-label="Paragraph style" disabled={!ready} value={format} onChange={e=>{setFormat(e.target.value); toolbarCommand("formatBlock",e.target.value);}}>
            <option value="p">Paragraph</option><option value="h2">Heading</option><option value="h3">Subheading</option>
          </select>
          <span className="sd-divider" aria-hidden="true"/>
          <button type="button" disabled={!ready} aria-label="Bold" title="Bold" onMouseDown={e=>e.preventDefault()} onClick={()=>toolbarCommand("bold")}><b>B</b></button>
          <button type="button" disabled={!ready} aria-label="Italic" title="Italic" onMouseDown={e=>e.preventDefault()} onClick={()=>toolbarCommand("italic")}><i>I</i></button>
          <button type="button" disabled={!ready} aria-label="Bulleted list" title="Bulleted list" onMouseDown={e=>e.preventDefault()} onClick={()=>toolbarCommand("insertUnorderedList")}><span aria-hidden="true">• ≡</span></button>
          <button type="button" disabled={!ready} aria-label="Numbered list" title="Numbered list" onMouseDown={e=>e.preventDefault()} onClick={()=>toolbarCommand("insertOrderedList")}><span aria-hidden="true">1 ≡</span></button>
          <span className="sd-divider" aria-hidden="true"/>
          <button type="button" disabled={!ready} onMouseDown={e=>e.preventDefault()} onClick={()=>showLink()}>Link</button>
          <button type="button" disabled={!ready} onMouseDown={e=>e.preventDefault()} onClick={()=>{rememberSelection();setFile(null);setCaption("");setMessage("");setPanel("image");}}>Image</button>
        </div>
        {panel==="link" && <form className="sd-insert" onSubmit={submitLink}>
          <label>Link text<input autoFocus value={caption} maxLength={1000} onChange={e=>setCaption(e.target.value)} placeholder="What the link says"/></label>
          <label>Web address<input value={url} required onChange={e=>setUrl(e.target.value)} placeholder="https://…"/></label>
          <div><button type="submit">{editingLink.current ? "Update link":"Insert link"}</button>
          {editingLink.current && studyLink(url) && <a href={studyLink(url)!} target="_blank" rel="noopener noreferrer">Open link ↗</a>}
          <button type="button" onClick={()=>setPanel(null)}>Cancel</button></div>
        </form>}
        {panel==="image" && <form className="sd-insert" onSubmit={addImage}>
          <label>Image file <span>(PNG, JPEG or WebP · 1.5 MB)</span><input autoFocus type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>setFile(e.target.files?.[0] ?? null)}/></label>
          <label>Image description<input value={caption} required maxLength={350} onChange={e=>setCaption(e.target.value)} placeholder="Describe what the image shows"/></label>
          <div><button type="submit" disabled={imageBusy}>Insert image</button><button type="button" onClick={()=>setPanel(null)}>Cancel</button></div>
        </form>}
        {message && <p className="sd-message" role="status">{message}</p>}
        <div className="sd-page">
          <input className="sd-title" aria-label="Document title" placeholder={defaultTitle} maxLength={160} disabled={!ready} value={title}
            onFocus={e=>{if (e.currentTarget.value===defaultTitle) e.currentTarget.select();}}
            onChange={e=>{setTitle(e.target.value);persist({title:e.target.value});}}
            onBlur={()=>{if (!title.trim()) {setTitle(defaultTitle);persist({title:defaultTitle});}}}/>
          <div className="sd-paper" ref={paper} role="textbox" aria-multiline="true" aria-label="Document body" data-placeholder="Write your notes here…" spellCheck
            contentEditable={ready} suppressContentEditableWarning onInput={bodyChanged} onMouseUp={rememberSelection} onKeyUp={rememberSelection} onBlur={rememberSelection}
            onKeyDown={e=>{if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase()==="k") { e.preventDefault(); showLink(); }}}
            onPaste={paste} onDrop={e=>{e.preventDefault();setMessage("Use Image to add a picture, or paste text into the page.");}}
            onClick={e=>{const link=(e.target as Element).closest("a"); if (link && !e.ctrlKey && !e.metaKey){e.preventDefault();showLink(link);}}}/>
        </div>
      </div>
    </section>;
  }
);
