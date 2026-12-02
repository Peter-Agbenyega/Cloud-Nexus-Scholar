import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GuidedNotebook } from "@/components/GuidedNotebook";

// A draft in the tutor represents an unfinished question. Switching explanation
// levels must keep it; opening another lesson must open a different tutor.
vi.mock("@/components/GuidedTutor", () => ({
  GuidedTutor: () => {
    const [draft, setDraft] = useState("");
    return <label>Tutor draft<input value={draft} onChange={event => setDraft(event.target.value)} /></label>;
  },
}));

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({matches:true, addEventListener:vi.fn(), removeEventListener:vi.fn()}));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("resumes the actual lesson and reading step, with the saved note and completion count", () => {
  const first = render(<GuidedNotebook />);
  expect(screen.queryByRole("button", {name:"Resume Learning"})).toBeNull();
  fireEvent.click(screen.getByRole("button", {name:"Start Learning"}));
  expect(screen.getByText("Saved on this device")).toBeVisible();
  fireEvent.click(screen.getByRole("button", {name:"Mark read & continue"}));
  expect(screen.getByRole("heading", {name:"A real-world analogy"})).toBeVisible();
  fireEvent.click(screen.getByText("My lesson notes"));
  fireEvent.change(screen.getByLabelText("Notes for Understanding Network Switches"), {target:{value:"Synthetic example: a known printer is on port 7."}});
  first.unmount();

  render(<GuidedNotebook />);
  expect(screen.getByRole("button", {name:"Resume Learning"})).toBeVisible();
  fireEvent.click(screen.getByRole("button", {name:"Resume Learning"}));
  expect(screen.getByRole("heading", {name:"A real-world analogy"})).toBeVisible();
  expect(screen.getByText("1 of 4 steps complete")).toBeVisible();
  fireEvent.click(screen.getByText("My lesson notes"));
  expect(screen.getByLabelText("Notes for Understanding Network Switches")).toHaveValue("Synthetic example: a known printer is on port 7.");
});

it("keeps the tutor while changing levels and scopes tutor drafts, notes and sources to each lesson", () => {
  render(<GuidedNotebook />);
  fireEvent.change(screen.getByLabelText("Tutor draft"), {target:{value:"Where does this frame go?"}});
  fireEvent.click(screen.getByRole("button", {name:/Professional$/}));
  expect(screen.getByLabelText("Tutor draft")).toHaveValue("Where does this frame go?");
  const sources = screen.getByRole("button", {name:"Sources"});
  fireEvent.click(sources);
  expect(screen.getByRole("link", {name:/Cisco.+video/i})).toBeVisible();
  const related = screen.getByRole("region", {name:"Related lessons"});
  fireEvent.click(within(related).getByRole("button", {name:"Reading MAC Addresses"}));
  expect(screen.getByRole("heading", {level:1, name:"Reading MAC Addresses"})).toBeVisible();
  expect(screen.queryByRole("link", {name:/Cisco.+video/i})).toBeNull();
  fireEvent.click(screen.getByRole("button", {name:"Tutor", exact:true}));
  expect(screen.getByLabelText("Tutor draft")).toHaveValue("");
  fireEvent.click(screen.getByText("My lesson notes"));
  expect(screen.getByLabelText("Notes for Reading MAC Addresses")).toHaveValue("");
  expect(screen.getByRole("link", {name:"Study documents"})).toHaveAttribute("href","/create?view=documents");
});
