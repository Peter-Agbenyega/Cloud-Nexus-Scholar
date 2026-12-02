import { guidedLessonById, guidedLessons, type SubjectId } from "./guided-lessons";

export const guidedSteps = ["plain", "analogy", "professional", "check"] as const;
type ReadingStep = typeof guidedSteps[number];
export type GuidedStep = ReadingStep | "complete";

export type GuidedCursor = { lessonId: string; subjectId: SubjectId; step: GuidedStep };
export type PageProgress = { step: GuidedStep; completedSteps: ReadingStep[]; selectedOption?: number; note: string };
export type GuidedBook = {
  current: GuidedCursor;
  progress: Record<string, PageProgress>;
  lastPageBySubject?: Partial<Record<SubjectId, string>>;
};
export type SavedBook = GuidedBook & { version: 1; revision: string; sequence: number };

export const guidedStoragePrefix = "scholar:guided-notebook:v1:";
export const emptyPage = (): PageProgress => ({ step: "plain", completedSteps: [], note: "" });
export const newBook = (): GuidedBook => ({
  current: { lessonId: "network-switches", subjectId: "networking", step: "plain" },
  progress: {},
});

type Action =
  | { type: "open"; id: string }
  | { type: "subject"; subjectId: SubjectId }
  | { type: "step"; step: GuidedStep }
  | { type: "advance" }
  | { type: "answer"; option: number }
  | { type: "note"; text: string };

export function changeBook(book: GuidedBook, action: Action): GuidedBook {
  if (action.type === "subject") {
    const previous = guidedLessonById(book.lastPageBySubject?.[action.subjectId] ?? "");
    const lesson = previous?.subjectId === action.subjectId ? previous : guidedLessons.find(item => item.subjectId === action.subjectId);
    return lesson ? changeBook(book, { type: "open", id: lesson.id }) : book;
  }
  const lesson = guidedLessonById(action.type === "open" ? action.id : book.current.lessonId);
  if (!lesson) return book;
  const page = { ...(book.progress[lesson.id] ?? emptyPage()) };
  const mark = (step: ReadingStep) => {
    if (!page.completedSteps.includes(step)) page.completedSteps = [...page.completedSteps, step];
  };
  const next = () => guidedSteps.find(step => !page.completedSteps.includes(step)) ?? "complete";
  switch (action.type) {
    case "open": break;
    case "step":
      if (action.step === "complete" && next() !== "complete") return book;
      page.step = action.step;
      break;
    case "note":
      page.note = action.text.slice(0, 12000);
      break;
    case "advance":
      if (page.step === "complete" || (page.step === "check" && page.selectedOption !== lesson.check.correctIndex)) return book;
      mark(page.step);
      page.step = next();
      break;
    case "answer":
      if (page.step !== "check" || !Number.isInteger(action.option) || !(action.option in lesson.check.options)) return book;
      page.selectedOption = action.option;
      if (action.option === lesson.check.correctIndex) {
        mark("check");
        if (next() === "complete") page.step = "complete";
      } else {
        page.completedSteps = page.completedSteps.filter(step => step !== "check");
      }
      break;
  }
  return {
    current: { lessonId: lesson.id, subjectId: lesson.subjectId, step: page.step },
    progress: { ...book.progress, [lesson.id]: page },
    lastPageBySubject: { ...book.lastPageBySubject, [lesson.subjectId]: lesson.id },
  };
}

function isStep(value: unknown): value is GuidedStep {
  return value === "complete" || guidedSteps.some(step => step === value);
}

function validateBook(value: SavedBook, key: string) {
  if (value?.version !== 1 || key !== guidedStoragePrefix + value.revision ||
      !Number.isSafeInteger(value.sequence) || value.sequence < 1 ||
      !value.progress || !value.current || typeof value.progress !== "object") return false;
  for (const [id, page] of Object.entries(value.progress)) {
    const lesson = guidedLessonById(id);
    if (!lesson || !page || !isStep(page.step) || typeof page.note !== "string" ||
        !Array.isArray(page.completedSteps) || new Set(page.completedSteps).size !== page.completedSteps.length ||
        !page.completedSteps.every(step => guidedSteps.includes(step)) ||
        (page.selectedOption !== undefined && (!Number.isInteger(page.selectedOption) || !(page.selectedOption in lesson.check.options))) ||
        (page.completedSteps.includes("check") !== (page.selectedOption === lesson.check.correctIndex)) ||
        (page.step === "complete" && page.completedSteps.length !== guidedSteps.length)) return false;
  }
  return guidedLessonById(value.current.lessonId)?.subjectId === value.current.subjectId &&
    value.progress[value.current.lessonId]?.step === value.current.step;
}

export function readGuidedBook(storage: Storage): SavedBook | null {
  let newest: SavedBook | null = null;
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index);
    if (!key?.startsWith(guidedStoragePrefix)) continue;
    const raw = storage.getItem(key);
    if (raw === null) continue;
    const book: SavedBook = JSON.parse(raw);
    if (!validateBook(book, key)) throw new Error("A saved notebook could not be read.");
    if (!newest || book.sequence > newest.sequence ||
        (book.sequence === newest.sequence && book.revision > newest.revision)) newest = book;
  }
  return newest;
}

export class NotebookConflict extends Error {
  constructor(public latest: SavedBook | null) { super("Another tab changed this notebook."); }
}

export function saveGuidedBook(storage: Storage, draft: GuidedBook, expectedRevision: string | null): SavedBook {
  const prior = readGuidedBook(storage);
  if ((prior?.revision ?? null) !== expectedRevision) throw new NotebookConflict(prior);
  const saved: SavedBook = {
    current: draft.current, progress: draft.progress, lastPageBySubject: draft.lastPageBySubject, version: 1,
    revision: crypto.randomUUID(), sequence: (prior?.sequence ?? 0) + 1,
  };
  const key = guidedStoragePrefix + saved.revision;
  const raw = JSON.stringify(saved);
  // Separate keys prevent a racing writer (or a quota failure) from destroying a snapshot.
  storage.setItem(key, raw);
  if (storage.getItem(key) !== raw) throw new Error("The notebook write could not be verified.");
  const latest = readGuidedBook(storage);
  if (latest?.revision !== saved.revision) throw new NotebookConflict(latest);
  if (prior) {
    // Cleanup is optional. The verified successor is already committed.
    try { storage.removeItem(guidedStoragePrefix + prior.revision); } catch {}
  }
  return saved;
}
