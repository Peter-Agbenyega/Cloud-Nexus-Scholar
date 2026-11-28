import { createRef } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StudyDocumentEditor, type StudyDocumentEditorHandle } from "@/components/StudyDocumentEditor";
import { exportStudyDocument, safeStudyHtml, studyImage } from "@/lib/study-document-markup";

describe("Study document", () => {
  it("inserts an editable coach reply with resources and preserves earlier notes across refreshes", async () => {
    const ref = createRef<StudyDocumentEditorHandle>();
    const view = render(<StudyDocumentEditor ref={ref} />);
    await waitFor(()=>expect(screen.getByRole("textbox",{name:"Document body"})).toHaveAttribute("contenteditable","true"));
    const body = screen.getByRole("textbox",{name:"Document body"});
    body.textContent = "The kubelet runs on the node.";
    fireEvent.input(body);
    act(()=>ref.current!.appendLesson({
      question:"What is Kubernetes?",answer:"A system that keeps apps running.",steps:["Pick the number of copies."],
      diagram:{title:"Desired state",steps:["Plan","Compare","Repair"]},practice:"Explain what happens when a pod stops.",
      image:{url:"/learning/kubernetes.svg",alt:"A cluster with two nodes"},
      resources:[{title:"Kubernetes video",url:"https://www.youtube.com/watch?v=test"}],
    }));
    await waitFor(()=>expect(screen.getByText("Saved on this device")).toBeInTheDocument());
    expect(body.textContent).toContain("The kubelet runs on the node.");
    expect(body.querySelector("h2")).toHaveTextContent("What is Kubernetes?");
    expect(body.querySelector("img")).toHaveAttribute("alt","A cluster with two nodes");
    expect(body.querySelector("a")).toHaveAttribute("href","https://www.youtube.com/watch?v=test");
    expect(body.querySelector("[data-study-flow]")?.children).toHaveLength(3);
    view.unmount();
    render(<StudyDocumentEditor />);
    await waitFor(()=>expect(screen.getByRole("textbox",{name:"Document body"})).toHaveTextContent("The kubelet runs on the node."));
    expect(screen.getByRole("textbox",{name:"Document body"})).toHaveTextContent("What is Kubernetes?");
  });

  it("adds and edits an external link and keeps documents distinct", async () => {
    render(<StudyDocumentEditor />);
    await waitFor(()=>expect(screen.getByLabelText("Document title")).toBeEnabled());
    fireEvent.change(screen.getByLabelText("Document title"),{target:{value:"Cluster notes"}});
    fireEvent.click(screen.getByRole("button",{name:"Link",exact:true}));
    fireEvent.change(screen.getByLabelText("Link text"),{target:{value:"Course"}});
    fireEvent.change(screen.getByLabelText("Web address"),{target:{value:"https://example.org/lab"}});
    fireEvent.click(screen.getByRole("button",{name:"Insert link"}));
    fireEvent.click(screen.getByRole("link",{name:"Course"}));
    fireEvent.change(screen.getByLabelText("Link text"),{target:{value:"Cluster course"}});
    fireEvent.click(screen.getByRole("button",{name:"Update link"}));
    await waitFor(()=>expect(screen.getByText("Saved on this device")).toBeInTheDocument());
    expect(screen.getByRole("textbox",{name:"Document body"}).querySelectorAll("a")).toHaveLength(1);
    fireEvent.click(screen.getByText("Documents",{selector:"summary"}));
    fireEvent.click(screen.getByRole("button",{name:"New document"}));
    expect(screen.getByRole("textbox",{name:"Document body"})).toBeEmptyDOMElement();
    fireEvent.click(screen.getByText("Documents",{selector:"summary"}));
    fireEvent.click(screen.getByRole("button",{name:"Cluster notes"}));
    expect(screen.getByRole("link",{name:"Cluster course"})).toHaveAttribute("href","https://example.org/lab");
  });

  it("keeps formatting and removes active content, unsafe destinations and tracking images", () => {
    const markup=safeStudyHtml('<p onclick="evil()"><b>safe</b><script>evil()</script><a href="javascript:evil()">bad link</a><a href="//bad.test">also bad</a><img src="https://track.invalid/open"><svg onload="evil()"></svg><img alt="cluster" src="/learning/kubernetes.svg"></p>');
    expect(markup).toBe('<p><b>safe</b>bad linkalso bad<img alt="cluster" src="/learning/kubernetes.svg"></p>');
    expect(safeStudyHtml('<span style="font-weight:700; font-style:italic; position:absolute">Retention</span>')).toBe("<strong><em>Retention</em></strong>");
    expect(studyImage('data:image/svg+xml;base64,AAA=')).toBe(false);
    expect(exportStudyDocument("<&",markup)).toContain("&lt;&amp;");
    expect(exportStudyDocument("Notes",markup)).toContain(window.location.origin + "/learning/kubernetes.svg");
  });
});
