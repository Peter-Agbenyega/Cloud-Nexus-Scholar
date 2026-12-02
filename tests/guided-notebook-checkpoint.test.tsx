import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useGuidedNotebook } from "@/hooks/useGuidedNotebook";
import { guidedLessonById } from "@/lib/guided-lessons";
import { guidedStoragePrefix, readGuidedBook } from "@/lib/guided-notebook-store";

describe("guided notebook checkpoints", () => {
  it("creates a checkpoint only on action, restores the exact step and does not claim unearned progress", () => {
    const first = renderHook(useGuidedNotebook);
    expect(first.result.current.checkpoint).toBeNull();
    expect(readGuidedBook(localStorage)).toBeNull();
    act(() => first.result.current.openLesson("network-switches"));
    expect(first.result.current.saveStatus).toBe("saved");
    act(() => first.result.current.advance());
    act(() => first.result.current.setNote("Synthetic switch note"));
    act(() => first.result.current.setStep("professional"));
    expect(first.result.current.progress["network-switches"].completedSteps).toEqual(["plain"]);
    first.unmount();
    const second = renderHook(useGuidedNotebook);
    expect(second.result.current.current).toEqual({ lessonId: "network-switches", subjectId: "networking", step: "professional" });
    expect(second.result.current.progress["network-switches"].note).toBe("Synthetic switch note");
    act(() => second.result.current.advance());
    expect(second.result.current.checkpoint?.step).toBe("analogy");
  });

  it("isolates pages and restores the answer, notes and exact learning step across subject switches", () => {
    const book = renderHook(useGuidedNotebook);
    const use = () => book.result.current;
    act(() => {
      use().setNote("Switch note");
      use().setStep("check");
      use().answerCheck(0);
      use().openLesson("mac-addresses");
      use().setNote("MAC note");
    });
    expect(use().progress["mac-addresses"].selectedOption).toBeUndefined();
    expect(use().progress["mac-addresses"].step).toBe("plain");
    act(() => use().openLesson("network-switches"));
    expect(use().progress["network-switches"]).toMatchObject({ completedSteps: [], note: "Switch note", selectedOption: 0, step: "check" });
    expect(use().progress["mac-addresses"].note).toBe("MAC note");
    act(() => use().answerCheck(guidedLessonById("network-switches")!.check.correctIndex));
    expect(use().current.step).toBe("check");
    act(() => use().advance());
    expect(use().current.step).toBe("plain");
    act(() => { use().advance(); use().advance(); use().advance(); });
    expect(use().checkpoint?.step).toBe("complete");
    book.unmount();
    const again = renderHook(useGuidedNotebook);
    expect(again.result.current.current.step).toBe("complete");
    expect(again.result.current.progress["network-switches"].completedSteps).toHaveLength(4);
  });

  it("reopens the previous page within each subject when switching notebooks", () => {
    const { result } = renderHook(useGuidedNotebook);
    act(() => {
      result.current.openLesson("ethernet-frames");
      result.current.advance();
      result.current.openSubject("python");
      result.current.setNote("Synthetic Python note");
      result.current.openSubject("networking");
    });
    expect(result.current.checkpoint).toEqual({ subjectId: "networking", lessonId: "ethernet-frames", step: "analogy" });
    expect(result.current.progress["ethernet-frames"].note).toBe("");
    expect(result.current.progress["python-lists"].note).toBe("Synthetic Python note");
  });

  it("preserves a verified checkpoint and the local draft through quota errors and retries", () => {
    const { result } = renderHook(useGuidedNotebook);
    act(() => result.current.openLesson("network-switches"));
    const disk = readGuidedBook(localStorage);
    const write = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new DOMException("Full", "QuotaExceededError"); });
    act(() => result.current.advance());
    act(() => result.current.setNote("Unsaved draft"));
    expect(result.current.saveStatus).toBe("unavailable");
    expect(result.current.checkpoint?.step).toBe("plain");
    expect(result.current.current.step).toBe("analogy");
    expect(result.current.progress["network-switches"].note).toBe("Unsaved draft");
    expect(readGuidedBook(localStorage)).toEqual(disk);
    write.mockRestore();
    act(() => result.current.retrySave());
    expect(result.current.saveStatus).toBe("saved");
    expect(readGuidedBook(localStorage)?.current.step).toBe("analogy");
  });

  it("preserves a changed revision and the stale tab's draft until the reader explicitly resumes", () => {
    const a = renderHook(useGuidedNotebook);
    act(() => a.result.current.setNote("Original"));
    const b = renderHook(useGuidedNotebook);
    act(() => a.result.current.setNote("Another tab's newer text"));
    act(() => b.result.current.setNote("Working draft"));
    expect(b.result.current.saveStatus).toBe("conflict");
    expect(b.result.current.progress["network-switches"].note).toBe("Working draft");
    act(() => b.result.current.resume());
    expect(b.result.current.saveStatus).toBe("saved");
    expect(b.result.current.progress["network-switches"].note).toBe("Another tab's newer text");
  });

  it("leaves existing documents untouched and never overwrites corrupted checkpoint data", () => {
    localStorage.setItem("scholar:study-document:version:synthetic", "Older synthetic record");
    const badKey = guidedStoragePrefix + "bad";
    localStorage.setItem(badKey, "{");
    const { result } = renderHook(useGuidedNotebook);
    expect(result.current.saveStatus).toBe("unavailable");
    act(() => result.current.setNote("Still available in this tab"));
    expect(result.current.progress["network-switches"].note).toContain("this tab");
    expect(result.current.checkpoint).toBeNull();
    expect(localStorage.getItem(badKey)).toBe("{");
    expect(localStorage.getItem("scholar:study-document:version:synthetic")).toContain("Older");
  });

  it("rejects a write that cannot be read back", () => {
    const { result } = renderHook(useGuidedNotebook);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {});
    act(() => result.current.setNote("Draft"));
    expect(result.current.saveStatus).toBe("unavailable");
    expect(result.current.checkpoint).toBeNull();
  });
});
