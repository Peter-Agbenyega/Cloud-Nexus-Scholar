"use client";

import { useEffect, useRef, useState } from "react";
import type { SubjectId } from "@/lib/guided-lessons";
import {
  changeBook, guidedStoragePrefix, newBook, NotebookConflict, readGuidedBook, saveGuidedBook,
  type GuidedBook, type GuidedStep, type SavedBook,
} from "@/lib/guided-notebook-store";

type SaveStatus = "loading" | "unsaved" | "saved" | "unavailable" | "conflict";
type State = {
  draft: GuidedBook;
  verified: SavedBook | null;
  expected: string | null;
  dirty: boolean;
  status: SaveStatus;
};
const initial = (): State => ({ draft: newBook(), verified: null, expected: null, dirty: false, status: "loading" });
function fromDisk(saved: SavedBook | null): State {
  return { draft: saved ?? newBook(), verified: saved, expected: saved?.revision ?? null, dirty: false, status: saved ? "saved" : "unsaved" };
}

export function useGuidedNotebook() {
  const [state, setState] = useState(initial);
  const live = useRef(state);
  function update(next: State) {
    live.current = next;
    setState(next);
  }
  function resume() {
    try { update(fromDisk(readGuidedBook(window.localStorage))); }
    catch { update({ ...live.current, status: "unavailable" }); }
  }
  useEffect(() => {
    resume();
    function refresh(event: StorageEvent) {
      if (event.key !== null && !event.key.startsWith(guidedStoragePrefix)) return;
      try {
        const saved = readGuidedBook(window.localStorage);
        const current = live.current;
        if ((saved?.revision ?? null) !== current.expected) {
          // Do not move the reader's cursor or replace text under their caret.
          update({ ...current, verified: saved, status: "conflict" });
        }
      } catch { update({ ...live.current, status: "unavailable" }); }
    }
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);

  function persist(draft: GuidedBook) {
    const current = live.current;
    try {
      const saved = saveGuidedBook(window.localStorage, draft, current.expected);
      update(fromDisk(saved));
    } catch (reason) {
      if (reason instanceof NotebookConflict) {
        update({ ...current, draft, verified: reason.latest, dirty: true, status: "conflict" });
      } else {
        update({ ...current, draft, dirty: true, status: "unavailable" });
      }
    }
  }
  function change(action: Parameters<typeof changeBook>[1]) {
    const current = live.current;
    if (current.status === "loading") return;
    const next = changeBook(current.draft, action);
    if (next !== current.draft) persist(next);
  }
  function retrySave() {
    if (live.current.dirty) persist(live.current.draft);
    else resume();
  }
  return {
    ready: state.status !== "loading",
    saveStatus: state.status,
    checkpoint: state.verified?.current ?? null,
    current: state.draft.current,
    progress: state.draft.progress,
    resume, retrySave,
    openSubject: (subjectId: SubjectId) => change({ type: "subject", subjectId }),
    openLesson: (id: string) => change({ type: "open", id }),
    setStep: (step: GuidedStep) => change({ type: "step", step }),
    advance: () => change({ type: "advance" }),
    answerCheck: (option: number) => change({ type: "answer", option }),
    setNote: (text: string) => change({ type: "note", text }),
  };
}
