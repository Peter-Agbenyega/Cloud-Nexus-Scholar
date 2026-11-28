import { describe, expect, it, vi } from "vitest";
import { openStudyStore, type StudyDocumentRecord } from "@/lib/study-document-store";

const doc: StudyDocumentRecord = { id: "lesson-a", title: "A study note", html: "<p>One</p>", updated: 0, revision: "" };

describe("persistent study documents", () => {
  it("reopens a saved document and commits new revisions independently", async () => {
    const store = await openStudyStore();
    const first = await store.save(doc, null);
    await store.save({ ...doc, id: "lesson-b" }, null);
    const reopened = await openStudyStore();
    expect(await reopened.list()).toContainEqual(first);
    const edited = await reopened.save({ ...first, html: "<p>Two</p>" }, first.revision);
    expect(edited.revision).not.toBe(first.revision);
    expect(edited.id).toBe(first.id);
    expect(await reopened.list()).toHaveLength(2);
    expect(await reopened.list()).toContainEqual(edited);
  });

  it("keeps both versions when two editors submit changes from the same revision", async () => {
    const store = await openStudyStore();
    const source = await store.save(doc, null);
    const newer = await store.save({ ...source, title: "First tab" }, source.revision);
    const other = await (await openStudyStore()).save({ ...source, title: "Second tab" }, source.revision);
    expect(newer.id).toBe(doc.id);
    expect(other.id).not.toBe(doc.id);
    expect(other.title).toMatch(/conflict copy/);
    expect(await store.list()).toEqual(expect.arrayContaining([newer, other]));
  });

  it("retains the last complete snapshot if writing hits the browser quota", async () => {
    const store = await openStudyStore();
    const saved = await store.save(doc, null);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new DOMException("Storage is full", "QuotaExceededError"); });
    await expect(store.save({ ...saved, html: "Additional text" }, saved.revision)).rejects.toThrow();
    expect(await store.list()).toEqual([saved]);
  });

  it("keeps valid documents accessible alongside corrupted local data", async () => {
    const store = await openStudyStore();
    const saved = await store.save(doc, null);
    localStorage.setItem("scholar:study-document:version:bad", "invalid JSON");
    expect(await store.list()).toEqual([saved]);
  });
});
