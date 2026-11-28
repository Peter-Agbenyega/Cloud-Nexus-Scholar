import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { CourseNotebook } from "@/app/revision/course-notebook";

beforeEach(() => localStorage.clear());

it("saves a Google document for one course and lets the learner remove it", () => {
  const { unmount } = render(<CourseNotebook course="CLCS 690" />);
  fireEvent.change(screen.getByLabelText("Link a Google Doc to this course"), {target: {value: "https://docs.google.com/document/d/test-id/edit?usp=sharing"}});
  fireEvent.click(screen.getByRole("button", {name: "Save link"}));
  expect(screen.getByRole("link", {name: "Open my Google Doc"})).toHaveAttribute("href", "https://docs.google.com/document/d/test-id/edit");
  unmount();
  const other = render(<CourseNotebook course="CTCH 635" />);
  expect(screen.queryByRole("link", {name: "Open my Google Doc"})).toBeNull();
  other.unmount();
  render(<CourseNotebook course="CLCS 690" />);
  fireEvent.click(screen.getByRole("button", {name: "Remove link"}));
  expect(localStorage.getItem("scholar:revision:google-doc:CLCS 690")).toBeNull();
});

it("only accepts a Google Docs document from the expected site", () => {
  render(<CourseNotebook course="CTCH 635" />);
  fireEvent.change(screen.getByLabelText("Link a Google Doc to this course"), {target: {value: "https://example.org/document/d/test-id/edit"}});
  fireEvent.click(screen.getByRole("button", {name: "Save link"}));
  expect(screen.getByRole("status")).toHaveTextContent("Paste a Google Docs document link");
  expect(localStorage.length).toBe(0);
});
