import { describe, expect, it, vi } from "vitest";
import { appendGuidedTurn, readGuidedTurns } from "@/lib/guided-tutor-store";
import type { StudyConversationTurn } from "@/lib/study-document-store";

function turn(question: string): StudyConversationTurn {
  return {
    question, level: "simple", origin: "library",
    answer: { answer: "Synthetic answer", steps: [], practice: "", resources: [] },
  };
}

describe("guided lesson tutor histories", () => {
  it("reopens independent lesson histories including earlier follow-ups", () => {
    const initial = turn("Where does a switch forward a known frame?");
    const followup = turn("What does that port mean?");
    const python = turn("What is a list?");
    expect(readGuidedTurns("network-switches")).toEqual([]);
    appendGuidedTurn("network-switches", initial);
    appendGuidedTurn("python-lists", python);
    expect(appendGuidedTurn("network-switches", followup)).toEqual([initial, followup]);
    expect(readGuidedTurns("python-lists")).toEqual([python]);
    expect(readGuidedTurns("network-switches")).toEqual([initial, followup]);
    expect(readGuidedTurns("mac-addresses")).toEqual([]);
    expect(() => readGuidedTurns("unrelated-working-document")).toThrow();
  });

  it("merges simultaneous independent answers and gives all readers the same order", () => {
    const a = turn("Original question");
    const b = turn("Concurrent B");
    const c = turn("Concurrent C");
    appendGuidedTurn("network-switches", a);
    const underlying = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementationOnce(function(this: Storage, key, value) {
      appendGuidedTurn("network-switches", c);
      underlying.call(this, key, value);
    });
    const result = appendGuidedTurn("network-switches", b);
    expect(result[0]).toEqual(a);
    expect(result).toHaveLength(3);
    expect(result).toEqual(expect.arrayContaining([b, c]));
    expect(readGuidedTurns("network-switches")).toEqual(result);
  });

  it("preserves unreadable records and leaves other lessons usable", () => {
    const malformed = "scholar:guided-tutor:v1:network-switches:bad-id";
    const damaged = JSON.stringify({id:"bad-id", order:1, turn:{question:"bad", answer:{}}});
    localStorage.setItem(malformed, damaged);
    expect(() => readGuidedTurns("network-switches")).toThrow();
    expect(() => appendGuidedTurn("network-switches", turn("Try again"))).toThrow();
    expect(localStorage.getItem(malformed)).toBe(damaged);
    expect(localStorage.length).toBe(1);
    expect(appendGuidedTurn("python-lists", turn("Python"))).toHaveLength(1);
  });

  it("reports quota and unverified writes, keeping the prior conversation and allowing retry", () => {
    const first = turn("First");
    const next = turn("Next");
    appendGuidedTurn("network-switches", first);
    vi.spyOn(Storage.prototype, "setItem")
      .mockImplementationOnce(() => { throw new DOMException("Full", "QuotaExceededError"); })
      .mockImplementationOnce(() => {});
    expect(() => appendGuidedTurn("network-switches", next)).toThrow();
    expect(() => appendGuidedTurn("network-switches", next)).toThrow();
    expect(readGuidedTurns("network-switches")).toEqual([first]);
    expect(appendGuidedTurn("network-switches", next)).toEqual([first, next]);
    expect(appendGuidedTurn("network-switches", next)).toEqual([first, next]);
  });
});
