import { guidedLessonById } from "./guided-lessons";
import { isStudyTurn } from "./study-conversation";
import type { StudyConversationTurn } from "./study-document-store";

type Entry = { id: string; order: number; turn: StudyConversationTurn };
const pendingIds = new WeakMap<StudyConversationTurn, { lessonId: string; id: string }>();

function prefixFor(lessonId: string) {
  if (!guidedLessonById(lessonId)) throw new Error("Unknown guided lesson.");
  return "scholar:guided-tutor:v1:" + lessonId + ":";
}

function readEntries(storage: Storage, prefix: string) {
  const entries: Entry[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!key?.startsWith(prefix)) continue;
    const raw = storage.getItem(key);
    if (!raw) throw new Error("A saved tutor exchange could not be read.");
    const entry: Entry = JSON.parse(raw);
    if (!entry || typeof entry.id !== "string" || key !== prefix + entry.id ||
        !Number.isSafeInteger(entry.order) || entry.order < 1 || !isStudyTurn(entry.turn)) {
      throw new Error("A saved tutor exchange could not be read.");
    }
    entries.push(entry);
  }
  // Concurrent answers may finish at the same position. Both records survive,
  // and every tab sees those ties in the same order.
  return entries.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
}

export function readGuidedTurns(lessonId: string): StudyConversationTurn[] {
  return readEntries(window.localStorage, prefixFor(lessonId)).map(entry => entry.turn);
}

export function appendGuidedTurn(lessonId: string, turn: StudyConversationTurn): StudyConversationTurn[] {
  const storage = window.localStorage;
  const prefix = prefixFor(lessonId);
  if (!isStudyTurn(turn)) throw new Error("This tutor exchange could not be saved.");
  const existing = readEntries(storage, prefix);
  const pending = pendingIds.get(turn);
  const id = pending?.lessonId === lessonId ? pending.id : crypto.randomUUID();
  // Reusing the same completed response after a verification error is idempotent.
  pendingIds.set(turn, { lessonId, id });
  const same = existing.find(entry => entry.id === id);
  if (same) {
    if (JSON.stringify(same.turn) !== JSON.stringify(turn)) throw new Error("A different exchange uses this identifier.");
    return existing.map(entry => entry.turn);
  }
  const order = (existing[existing.length - 1]?.order ?? 0) + 1;
  const value = JSON.stringify({ id, order, turn });
  const key = prefix + id;
  storage.setItem(key, value);
  if (storage.getItem(key) !== value) throw new Error("The tutor exchange could not be verified.");
  const saved = readEntries(storage, prefix);
  if (!saved.some(entry => entry.id === id)) throw new Error("The saved tutor exchange could not be reopened.");
  return saved.map(entry => entry.turn);
}
