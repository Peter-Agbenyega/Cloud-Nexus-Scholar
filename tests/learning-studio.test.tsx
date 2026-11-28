import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { LearningStudio } from "@/components/LearningStudio";

const route = vi.hoisted(() => ({ query: "" }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(route.query) }));

describe("document creation studio", () => {
  afterEach(() => { route.query = ""; vi.unstubAllGlobals(); });

  it("answers the learner’s exact misspelled question when live AI is offline, shows media and inserts the answer", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 401 })));
    render(<LearningStudio />);
    const body = screen.getByRole("textbox", { name: "Document body" });
    await waitFor(() => expect(body).toHaveAttribute("contenteditable","true"));
    body.innerHTML = "<p>My own opening note</p>";
    fireEvent.input(body);
    fireEvent.change(screen.getByLabelText("Your question"), {target: {value:"what is kubenetes"}});
    fireEvent.click(screen.getByRole("button", {name:"Explain"}));
    const result = await screen.findByRole("article", {name:"Coach answer"});
    expect(within(result).getByText(/Saved course explanation/)).toBeVisible();
    expect(within(result).getByRole("img")).toHaveAttribute("src","/learning/kubernetes.svg");
    expect(within(result).getByRole("link", {name:/Watch/i})).toHaveAttribute("href",expect.stringMatching(/^https:/));
    fireEvent.click(within(result).getByRole("button",{name:"Add answer to document"}));
    await waitFor(() => expect(body).toHaveTextContent(/Kubernetes/i));
    expect(body).toHaveTextContent("My own opening note");
    expect(within(body).getByRole("img")).toBeInTheDocument();
  });

  it("loads a linked topic without sending it and only searches the resource collection on request", async () => {
    route.query = "topic=Kubernetes";
    const fetch = vi.fn().mockResolvedValue(Response.json({resources:[{title:"Learn search result",url:"https://learn.microsoft.com/en-us/training/"}]})); vi.stubGlobal("fetch",fetch);
    render(<LearningStudio />);
    await waitFor(() => expect(screen.getByLabelText("Your question")).toHaveValue("Kubernetes"));
    fireEvent.click(screen.getByRole("button", {name:"Find links"}));
    expect(fetch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", {name:"Search",exact:true}));
    const results = await screen.findByRole("region", {name:"Search results"});
    const link = within(results).getAllByRole("link")[0];
    fireEvent.click(within(results).getByRole("button",{name:"Insert link to "+link.textContent}));
    await waitFor(() => expect(within(screen.getByRole("textbox",{name:"Document body"})).getByRole("link")).toHaveAttribute("href",link.getAttribute("href")));
    expect(await screen.findByRole("link",{name:"Learn search result"})).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0][0]).toBe("/api/learning-links");
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({q:"Kubernetes"});
  });
  it("switches an answered question to professional level and keeps the live explanation", async () => {
    const answer = {answer:"The reconciliation loop compares desired and observed state.",steps:["Compare replica counts."],resources:[],practice:"Describe the desired state."};
    const fetch = vi.fn().mockImplementation(() => Promise.resolve(Response.json(answer)));
    vi.stubGlobal("fetch", fetch);
    render(<LearningStudio />);
    fireEvent.change(screen.getByLabelText("Your question"), {target:{value:"What is Kubernetes?"}});
    fireEvent.click(screen.getByRole("button",{name:"Explain",exact:true}));
    expect(await screen.findByText("Live coach · Simple")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button",{name:"Go deeper"}));
    expect(await screen.findByText("Live coach · Professional")).toBeInTheDocument();
    const request = JSON.parse(fetch.mock.calls[1][1].body);
    expect(request.question).toBe("What is Kubernetes?");
    expect(request.level).toBe("professional");
    expect(request.history).toHaveLength(2);
  });

});
