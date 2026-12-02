import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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
    const fetch = vi.fn().mockImplementation(async (url: string) => Response.json(url === "/api/classroom"
      ? {providers:["openai"]} : {resources:[{title:"Learn search result",url:"https://learn.microsoft.com/en-us/training/"}]}));
    vi.stubGlobal("fetch",fetch);
    render(<LearningStudio />);
    await waitFor(() => expect(screen.getByLabelText("Your question")).toHaveValue("Kubernetes"));
    fireEvent.click(screen.getByRole("button", {name:"Find links"}));
    expect(fetch.mock.calls.every(([,init]) => !init?.method)).toBe(true);
    fireEvent.click(screen.getByRole("button", {name:"Search",exact:true}));
    const results = await screen.findByRole("region", {name:"Search results"});
    const link = within(results).getAllByRole("link")[0];
    fireEvent.click(within(results).getByRole("button",{name:"Insert link to "+link.textContent}));
    await waitFor(() => expect(within(screen.getByRole("textbox",{name:"Document body"})).getByRole("link")).toHaveAttribute("href",link.getAttribute("href")));
    expect(await screen.findByRole("link",{name:"Learn search result"})).toBeInTheDocument();
    const searches = fetch.mock.calls.filter(([url])=>url === "/api/learning-links");
    expect(searches).toHaveLength(1);
    expect(JSON.parse(searches[0][1].body)).toEqual({q:"Kubernetes"});
  });
  it("switches an answered question to professional level and keeps the live explanation", async () => {
    const answer = {answer:"The reconciliation loop compares desired and observed state.",steps:["Compare replica counts."],resources:[],practice:"Describe the desired state."};
    const fetch = vi.fn().mockImplementation((_url, init) => Promise.resolve(Response.json(init?.method === "POST" ? answer : {providers:["openai"]})));
    vi.stubGlobal("fetch", fetch);
    render(<LearningStudio />);
    await waitFor(() => expect(screen.getByRole("textbox",{name:"Document body"})).toHaveAttribute("contenteditable","true"));
    fireEvent.change(screen.getByLabelText("Your question"), {target:{value:"What is Kubernetes?"}});
    fireEvent.click(screen.getByRole("button",{name:"Explain",exact:true}));
    expect(await screen.findByText("OpenAI · Simple")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button",{name:"Go deeper"}));
    expect(await screen.findByText("OpenAI · Professional")).toBeInTheDocument();
    const request = JSON.parse(fetch.mock.calls.filter(([,init])=>init?.method === "POST")[1][1].body);
    expect(request.question).toBe("What is Kubernetes?");
    expect(request.level).toBe("professional");
    expect(request.history).toHaveLength(2);
  });


  it("restores each document's conversation and sends earlier steps, practice and links to the selected coach", async () => {
    const received: {question:string; provider:string; history:{role:string; content:string}[]}[] = [];
    const fetch = vi.fn().mockImplementation(async (_url, init) => {
      if (init.method !== "POST") return Response.json({providers:["openai","gemini"]});
      const request = JSON.parse(init.body);
      received.push(request);
      return Response.json({provider: request.provider, answer: "The answer to " + request.question,
        steps:["Check the replica count."], practice:"Suppose the clinic requests three Pods.",
        resources:[{title:"Read the Kubernetes overview",url:"https://kubernetes.io/docs/concepts/overview/"}]});
    });
    vi.stubGlobal("fetch",fetch);
    const app = render(<LearningStudio/>);
    await waitFor(() => expect(screen.getByRole("textbox",{name:"Document body"})).toHaveAttribute("contenteditable","true"));
    fireEvent.change(screen.getByLabelText("Your question"),{target:{value:"Explain Kubernetes"}});
    fireEvent.click(screen.getByRole("button",{name:"Explain",exact:true}));
    await screen.findByRole("button",{name:"Send follow-up"});
    expect(screen.getByText("OpenAI · Simple")).toBeVisible();
    fireEvent.change(screen.getByLabelText("AI coach"),{target:{value:"gemini"}});
    for (let i=1;i<=4;i++) {
      fireEvent.change(screen.getByLabelText("Your follow-up"),{target:{value:"Explain step "+i}});
      fireEvent.click(screen.getByRole("button",{name:"Send follow-up"}));
      await screen.findByRole("heading",{name:"Explain step "+i,exact:true});
    }
    const last = received.at(-1)!;
    expect(last.provider).toBe("gemini");
    expect(last.history).toHaveLength(8);
    expect(last.history[0].content).toBe("Explain Kubernetes");
    expect(last.history[1].content).toContain("Check the replica count.");
    expect(last.history[1].content).toContain("Suppose the clinic requests three Pods.");
    expect(last.history[1].content).toContain("https://kubernetes.io/");
    await screen.findByText("Saved on this device");
    app.unmount();
    render(<LearningStudio/>);
    expect(await screen.findByRole("heading",{name:"Explain step 4"})).toBeVisible();
    expect(screen.getByText("Gemini · Simple")).toBeVisible();
    expect(screen.getByRole("region",{name:"Earlier exchanges"}).querySelectorAll("summary").length).toBeGreaterThanOrEqual(4);
    fireEvent.click(screen.getByLabelText("Open document menu"));
    fireEvent.click(screen.getByRole("button",{name:"New document"}));
    expect(screen.getByLabelText("Your question")).toHaveValue("");
    expect(screen.queryByRole("article",{name:"Coach answer"})).toBeNull();
    fireEvent.change(screen.getByLabelText("Your question"),{target:{value:"Explain backups"}});
    fireEvent.click(screen.getByRole("button",{name:"Explain",exact:true}));
    await screen.findByRole("heading",{name:"Explain backups"});
    expect(received.at(-1)?.history).toEqual([]);
    fireEvent.click(screen.getByLabelText("Open document menu"));
    fireEvent.click(screen.getByRole("button",{name:"Explain Kubernetes",exact:true}));
    expect(screen.getByRole("heading",{name:"Explain step 4"})).toBeVisible();
    expect(screen.queryByRole("heading",{name:"Explain backups"})).toBeNull();
  });

  it("preserves a failed follow-up and the prior response for retry", async () => {
    const fetch = vi.fn().mockImplementation(async (_url, init) => {
      if (init.method !== "POST") return Response.json({providers:["openai"]});
      const request = JSON.parse(init.body);
      return request.history.length
        ? Response.json({error:"The provider is temporarily busy."},{status:429})
        : Response.json({answer:"A Pod runs one or more containers.",steps:[],practice:"",resources:[]});
    });
    vi.stubGlobal("fetch",fetch);
    render(<LearningStudio/>);
    await waitFor(() => expect(screen.getByRole("textbox",{name:"Document body"})).toHaveAttribute("contenteditable","true"));
    fireEvent.change(screen.getByLabelText("Your question"),{target:{value:"What is Kubernetes?"}});
    fireEvent.click(screen.getByRole("button",{name:"Explain",exact:true}));
    await screen.findByRole("button",{name:"Send follow-up"});
    fireEvent.change(screen.getByLabelText("Your follow-up"),{target:{value:"Compare that with a Kubernetes service"}});
    fireEvent.click(screen.getByRole("button",{name:"Send follow-up"}));
    expect(await screen.findByRole("alert")).toHaveTextContent("The provider is temporarily busy.");
    expect(screen.getByLabelText("Your follow-up")).toHaveValue("Compare that with a Kubernetes service");
    expect(screen.getByRole("heading",{name:"What is Kubernetes?"})).toBeVisible();
    expect(screen.getByRole("link",{name:"Connect Gemini"})).toHaveAttribute("href","/connect/gemini");
  });

  it("opens a separate document for a linked topic and restores each document's notes and history", async () => {
    const requests: { question: string; history: { content: string }[] }[] = [];
    vi.stubGlobal("fetch", vi.fn(async (_url, init) => {
      if (init.method !== "POST") return Response.json({providers:["openai"]});
      const request = JSON.parse(init.body);
      requests.push(request);
      return Response.json({answer:"Explanation for " + request.question,steps:[],practice:"",resources:[]});
    }));
    const legacy = render(<LearningStudio/>);
    const body = screen.getByRole("textbox", {name:"Document body"});
    await waitFor(() => expect(body).toHaveAttribute("contenteditable","true"));
    fireEvent.change(screen.getByLabelText("Document title"), {target:{value:"My old document"}});
    body.innerHTML = "<p>Earlier switch notes</p>";
    fireEvent.input(body);
    fireEvent.change(screen.getByLabelText("Your question"), {target:{value:"How does a switch work?"}});
    fireEvent.click(screen.getByRole("button",{name:"Explain",exact:true}));
    await screen.findByRole("heading",{name:"How does a switch work?"});
    await screen.findByText("Saved on this device");
    legacy.unmount();

    route.query = "topic=Linux+permissions";
    const topic = render(<LearningStudio/>);
    await waitFor(() => expect(screen.getByLabelText("Document title")).toHaveValue("Linux permissions"));
    expect(screen.getByLabelText("Your question")).toHaveValue("Linux permissions");
    expect(screen.getByRole("textbox",{name:"Document body"})).toBeEmptyDOMElement();
    expect(screen.queryByText("Earlier switch notes")).toBeNull();
    fireEvent.click(screen.getByRole("button",{name:"Explain",exact:true}));
    await screen.findByRole("heading",{name:"Linux permissions"});
    expect(requests.at(-1)?.history).toEqual([]);
    fireEvent.click(screen.getByRole("button",{name:"Find links"}));
    fireEvent.click(screen.getByRole("button",{name:"Ask coach"}));
    fireEvent.change(screen.getByLabelText("Your follow-up"), {target:{value:"What about read permission?"}});
    fireEvent.click(screen.getByRole("button",{name:"Send follow-up"}));
    await screen.findByRole("heading",{name:"What about read permission?"});
    expect(requests.at(-1)?.history[0].content).toBe("Linux permissions");

    fireEvent.click(screen.getByLabelText("Open document menu"));
    fireEvent.click(screen.getByRole("button",{name:"My old document"}));
    expect(screen.getByRole("textbox",{name:"Document body"})).toHaveTextContent("Earlier switch notes");
    expect(screen.getByRole("heading",{name:"How does a switch work?"})).toBeVisible();
    topic.unmount();
    route.query = "view=documents";
    const files = render(<LearningStudio/>);
    expect(await screen.findByRole("heading",{name:"How does a switch work?"})).toBeVisible();
    route.query = "topic=Linux+permissions";
    files.rerender(<LearningStudio/>);
    expect(await screen.findByRole("heading",{name:"What about read permission?"})).toBeVisible();
    expect(screen.queryByText("Earlier switch notes")).toBeNull();
    expect(screen.getByLabelText("Your follow-up")).toHaveValue("");
  });

  it("discards a previous topic's late provider response when the linked topic changes", async () => {
    let respond!: (response: Response) => void;
    vi.stubGlobal("fetch", vi.fn(async (_url, init) => {
      if (init.method !== "POST") return Response.json({providers:["openai"]});
      return new Promise<Response>(resolve => { respond = resolve; });
    }));
    route.query = "topic=Networking";
    const app = render(<LearningStudio/>);
    await waitFor(() => expect(screen.getByRole("button",{name:"Explain",exact:true})).toBeEnabled());
    fireEvent.click(screen.getByRole("button",{name:"Explain",exact:true}));
    await screen.findByRole("button",{name:"Thinking…"});
    route.query = "topic=Linux";
    app.rerender(<LearningStudio/>);
    await waitFor(() => expect(screen.getByLabelText("Your question")).toHaveValue("Linux"));
    await act(async () => respond(Response.json({answer:"Old topic response",steps:[],practice:"",resources:[]})));
    expect(screen.queryByText("Old topic response")).toBeNull();
    expect(screen.getByRole("button",{name:"Explain",exact:true})).toBeEnabled();
  });
});
