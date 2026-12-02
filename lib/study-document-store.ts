import type { StudyAnswer, StudyLevel } from "./studio-learning";

export type StudyConversationTurn = {
  question: string;
  answer: StudyAnswer;
  level: StudyLevel;
  origin: "live" | "library";
  provider?: "openai" | "gemini";
};

export type StudyDocumentRecord = {
  id: string;
  title: string;
  html: string;
  updated: number;
  revision: string;
  topicKey?: string;
  conversation?: StudyConversationTurn[];
};

export interface StudyStore {
  list(): Promise<StudyDocumentRecord[]>;
  save(record: StudyDocumentRecord, expectedRevision: string | null): Promise<StudyDocumentRecord>;
}

const databaseName = "cloud-nexus-study-studio";
const collection = "documents";
const localPrefix = "scholar:study-document:version:";

function isRecord(value: unknown): value is StudyDocumentRecord {
  if (!value || typeof value !== "object") return false;
  const doc = value as Partial<StudyDocumentRecord>;
  return typeof doc.id === "string" && !!doc.id && typeof doc.title === "string" &&
    typeof doc.html === "string" && typeof doc.updated === "number" && Number.isFinite(doc.updated) &&
    typeof doc.revision === "string" && !!doc.revision;
}

function savedVersion(doc: StudyDocumentRecord, expected: string | null, existing: unknown) {
  if (typeof doc.id !== "string" || !doc.id || typeof doc.html !== "string" || typeof doc.title !== "string") {
    throw new Error("The document is missing its title, body, or identifier.");
  }
  if (existing !== undefined && !isRecord(existing)) {
    throw new Error("A stored copy could not be read. Export your document to keep your edits.");
  }
  const revision = crypto.randomUUID();
  const conflict = isRecord(existing) && existing.revision !== expected;
  return {
    id: conflict ? crypto.randomUUID() : doc.id,
    title: conflict ? (doc.title || "Untitled") + " (conflict copy)" : doc.title,
    html: doc.html,
    ...(typeof doc.topicKey === "string" && { topicKey: doc.topicKey }),
    ...(doc.conversation && { conversation: doc.conversation }),
    updated: Date.now(),
    revision,
  };
}

function newestFirst(a: StudyDocumentRecord, b: StudyDocumentRecord) {
  return b.updated - a.updated || b.revision.localeCompare(a.revision);
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    let blocked = false;
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(collection)) {
        request.result.createObjectStore(collection, { keyPath: "id" });
      }
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => { blocked = true; reject(new Error("Document storage is busy in another tab.")); };
    request.onsuccess = () => {
      const db = request.result;
      if (blocked) { db.close(); return; }
      db.onversionchange = () => db.close();
      resolve(db);
    };
  });
}

function databaseStore(db: IDBDatabase): StudyStore {
  return {
    list: () => new Promise((resolve, reject) => {
      const tx = db.transaction(collection, "readonly");
      const request = tx.objectStore(collection).getAll();
      tx.oncomplete = () => resolve(request.result.filter(isRecord).sort(newestFirst));
      tx.onabort = () => reject(tx.error || new Error("Could not open the saved documents."));
    }),
    save: (doc, expected) => new Promise((resolve, reject) => {
      const tx = db.transaction(collection, "readwrite");
      const store = tx.objectStore(collection);
      const read = store.get(doc.id);
      let saved: StudyDocumentRecord;
      let error: unknown;
      read.onsuccess = () => {
        try {
          saved = savedVersion(doc, expected, read.result);
          store.put(saved);
        } catch (reason) { error = reason; tx.abort(); }
      };
      tx.oncomplete = () => resolve(saved);
      tx.onabort = () => reject(error || tx.error || new Error("Could not save the document. Export a copy to keep your work."));
    }),
  };
}

function localDocuments(storage: Storage) {
  const records: StudyDocumentRecord[] = [];
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index);
    if (!key?.startsWith(localPrefix)) continue;
    const raw = storage.getItem(key);
    if (!raw) continue;
    try {
      const record: unknown = JSON.parse(raw);
      if (isRecord(record) && key === localPrefix + record.revision) records.push(record);
    } catch { /* Preserve unreadable entries and allow the other documents to open. */ }
  }
  const ids = new Set<string>();
  // Browsers without Web Locks can publish two children of the same revision at once.
  // Both writes have unique storage keys; give the extra copy its own visible identity.
  return records.sort(newestFirst).map(doc => {
    if (ids.has(doc.id)) return { ...doc, id: "copy-" + doc.revision, title: (doc.title || "Untitled") + " (conflict copy)" };
    ids.add(doc.id);
    return doc;
  });
}

function browserStore(storage: Storage): StudyStore {
  return {
    list: async () => localDocuments(storage),
    async save(doc, expected) {
      const write = () => {
        const existing = localDocuments(storage).find(item => item.id === doc.id);
        const saved = savedVersion(doc, expected, existing);
        // Publish first. A quota failure leaves the previous snapshot intact.
        storage.setItem(localPrefix + saved.revision, JSON.stringify(saved));
        if (existing && saved.id === doc.id && expected === existing.revision) {
          storage.removeItem(localPrefix + existing.revision);
        }
        return saved;
      };
      if (navigator.locks) return navigator.locks.request(databaseName, write);
      return write();
    },
  };
}

export async function openStudyStore(): Promise<StudyStore> {
  let local: StudyStore | undefined;
  try { local = browserStore(window.localStorage); } catch { /* Browser privacy settings may deny access. */ }
  let db: IDBDatabase;
  try { db = await openDatabase(); }
  catch {
    if (local) return local;
    throw new Error("This browser cannot save documents. Export a copy before leaving the page.");
  }
  const primary = databaseStore(db);
  if (!local) return primary;

  // Documents written during an IndexedDB outage stay accessible in their original store.
  const fallback = local;
  const fallbackIds = new Set<string>();
  return {
    async list() {
      const primaryDocs = await primary.list();
      const primaryIds = new Set(primaryDocs.map(doc => doc.id));
      const secondaryDocs = (await fallback.list().catch(() => [])).filter(doc => !primaryIds.has(doc.id));
      fallbackIds.clear();
      secondaryDocs.forEach(doc => fallbackIds.add(doc.id));
      return [...primaryDocs, ...secondaryDocs].sort(newestFirst);
    },
    async save(doc, expected) {
      if (!fallbackIds.has(doc.id)) return primary.save(doc, expected);
      const saved = await fallback.save(doc, expected);
      fallbackIds.add(saved.id);
      return saved;
    },
  };
}
