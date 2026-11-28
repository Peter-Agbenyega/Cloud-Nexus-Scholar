import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { UnitWorkspace } from "@/components/unit-workspace";
import { CLCS605_COURSE, CLCS605_UNITS } from "@/lib/syllabus-data";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

afterEach(() => { cleanup(); sessionStorage.clear(); vi.unstubAllGlobals(); });

it("opens CLCS 605 Unit 1 as an editable study topic and requires a deliberate action to pass a private draft", () => {
  const fetchMock = vi.fn(() => { throw new Error("Opening a unit should not call the tutor"); });
  vi.stubGlobal("fetch", fetchMock);
  const unit = CLCS605_UNITS[0];
  render(<UnitWorkspace course={CLCS605_COURSE} unit={unit} />);
  const link = screen.getByRole("link", { name: "Open unit in study document" });
  const address = new URL(link.getAttribute("href")!, "https://example.com");
  expect(address.pathname).toBe("/create");
  expect(address.searchParams.get("topic")).toBe(unit.topic);
  const tools = screen.getByText("Assignments, drafts, and scores").closest("details")!;
  expect(tools.open).toBe(false);
  tools.open = true;
  const discussion = unit.assignments.find(x => x.type === "discussion")!;
  fireEvent.change(screen.getByRole("textbox", {name: discussion.title + " draft"}), {target: {value: "My private lab observation."}});
  expect(sessionStorage.getItem("scholar:studio:prompt")).toBeNull();
  fireEvent.click(screen.getByRole("button", {name: "Review draft in study document"}));
  expect(push).toHaveBeenCalledWith("/create?from=course");
  expect(sessionStorage.getItem("scholar:studio:prompt")).toContain("My private lab observation.");
  expect(fetchMock).not.toHaveBeenCalled();
});
