export interface StudyLessonContent {
  question: string;
  answer: string;
  steps: string[];
  practice: string;
  resources: { title: string; url: string }[];
  diagram?: { title: string; steps: string[] };
  image?: { url: string; alt: string };
}

const keep = new Set(["P", "DIV", "BR", "H2", "H3", "STRONG", "B", "I", "EM", "U", "S", "UL", "OL", "LI",
  "BLOCKQUOTE", "PRE", "CODE", "FIGURE", "FIGCAPTION", "HR"]);
const discard = new Set(["SCRIPT", "STYLE", "IFRAME", "FRAME", "OBJECT", "EMBED", "FORM", "INPUT", "TEXTAREA", "SELECT",
  "BUTTON", "LINK", "META", "BASE", "TEMPLATE", "AUDIO", "VIDEO", "SOURCE", "NOSCRIPT"]);
export const maxImageBytes = 1_500_000;

export function studyLink(input: string): string | null {
  try {
    const address = new URL(input.trim(), window.location.origin);
    const relative = /^\/(?!\/)/.test(input.trim());
    if (address.username || address.password || (!relative && !/^https?:\/\//i.test(input.trim()))) return null;
    if (!["http:", "https:"].includes(address.protocol)) return null;
    if (relative && address.origin !== window.location.origin) return null;
    return relative ? address.pathname + address.search + address.hash : address.href;
  } catch { return null; }
}

export function studyImage(input: string): boolean {
  const match = /^data:image\/(png|jpeg|webp);base64,([a-z\d+/]+={0,2})$/i.exec(input);
  if (match) {
    const data = match[2];
    if (data.length > Math.ceil(maxImageBytes / 3) * 4 || data.length < 12) return false;
    try {
      const header = atob(data.slice(0, 16));
      if (match[1].toLowerCase() === "png") return header.startsWith("\x89PNG\r\n\x1a\n");
      if (match[1].toLowerCase() === "jpeg") return header.startsWith("\xff\xd8\xff");
      return header.startsWith("RIFF") && header.slice(8, 12) === "WEBP";
    } catch { return false; }
  }
  // Course images are served from the app. Pasted remote tracking images are discarded.
  return /^\/(?!\/)(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:png|jpe?g|webp|svg)$/i.test(input);
}

function clean(node: Node, into: Node, depth: number) {
  if (depth > 60) return;
  if (node.nodeType === 3) {
    into.appendChild(document.createTextNode(node.textContent ?? ""));
    return;
  }
  if (node.nodeType !== 1) return;
  const el = node as Element;
  if (el.namespaceURI !== "http://www.w3.org/1999/xhtml" || discard.has(el.tagName)) return;
  const tag = el.tagName;
  let next: Node = into;
  if (tag === "A") {
    const href = studyLink(el.getAttribute("href") ?? "");
    if (href) {
      const link = document.createElement("a");
      link.setAttribute("href", href); link.target = "_blank"; link.rel = "noopener noreferrer";
      into.appendChild(link); next = link;
    }
  } else if (tag === "IMG") {
    const src = el.getAttribute("src") ?? "";
    if (studyImage(src)) {
      const image = document.createElement("img");
      image.alt = (el.getAttribute("alt") ?? "").slice(0, 350);
      image.setAttribute("src", src);
      into.appendChild(image);
    }
    return;
  } else if (tag === "SPAN") {
    // Safari, Word and other editors sometimes encode emphasis with inline CSS.
    // Keep only these two semantic formats when importing; do not copy any styles.
    const style = (el as HTMLElement).style;
    if (style.fontWeight === "bold" || Number(style.fontWeight) >= 600) {
      const strong = document.createElement("strong");
      next.appendChild(strong); next = strong;
    }
    if (style.fontStyle === "italic") {
      const em = document.createElement("em");
      next.appendChild(em); next = em;
    }
  } else if (keep.has(tag)) {
    const kept = document.createElement(tag.toLowerCase());
    if (tag === "OL" && el.getAttribute("data-study-flow") === "true") kept.dataset.studyFlow = "true";
    into.appendChild(kept); next = kept;
  } else if (/^H[1-6]$/.test(tag)) {
    const heading = document.createElement("h3");
    into.appendChild(heading); next = heading;
  }
  for (const child of el.childNodes) clean(child, next, depth + 1);
}

export function safeStudyHtml(value: string): string {
  const template = document.createElement("template");
  template.innerHTML = value;
  const holder = document.createElement("div");
  for (const node of template.content.childNodes) clean(node, holder, 0);
  return holder.innerHTML;
}

function textBlock(tag: string, value: string) {
  const element = document.createElement(tag);
  element.textContent = value;
  return element;
}

export function lessonMarkup(lesson: StudyLessonContent): string {
  const holder = document.createElement("div");
  holder.append(textBlock("h2", lesson.question));
  for (const paragraph of lesson.answer.split(/\n\s*\n/)) holder.append(textBlock("p", paragraph));
  if (lesson.image && studyImage(lesson.image.url)) {
    const figure = document.createElement("figure");
    const image = document.createElement("img");
    image.alt = lesson.image.alt; image.setAttribute("src", lesson.image.url); figure.append(image);
    holder.append(figure);
  }
  if (lesson.diagram?.steps.length) {
    const figure = document.createElement("figure");
    const sequence = document.createElement("ol"); sequence.dataset.studyFlow = "true";
    diagramSteps(lesson.diagram.steps, sequence);
    figure.append(textBlock("figcaption", lesson.diagram.title), sequence);
    holder.append(figure);
  }
  if (lesson.steps.length) {
    const list = document.createElement("ol");
    diagramSteps(lesson.steps, list); holder.append(list);
  }
  if (lesson.practice) holder.append(textBlock("h3", "Try it"), textBlock("p", lesson.practice));
  const resources = document.createElement("ul");
  for (const resource of lesson.resources) {
    const href = studyLink(resource.url);
    if (!href) continue;
    const li = document.createElement("li");
    const link = textBlock("a", resource.title);
    link.setAttribute("href", href); link.setAttribute("target", "_blank"); link.setAttribute("rel", "noopener noreferrer");
    li.append(link); resources.append(li);
  }
  if (resources.childNodes.length) holder.append(textBlock("h3", "Keep learning"), resources);
  return holder.innerHTML;
}

function diagramSteps(items: string[], list: HTMLOListElement) {
  for (const item of items) list.append(textBlock("li", item));
}

export function exportStudyDocument(title: string, html: string) {
  const page = document.implementation.createHTMLDocument(title || "Untitled document");
  page.documentElement.lang = "en";
  const charset = page.createElement("meta"); charset.setAttribute("charset", "utf-8"); page.head.prepend(charset);
  const style = page.createElement("style");
  style.textContent = "body{max-width:47rem;margin:3rem auto;padding:0 1.5rem;font:18px/1.65 Georgia,serif;color:#272535}h1,h2,h3,figcaption{line-height:1.25}img{max-width:100%;height:auto}a{color:#5136a4}blockquote{border-left:3px solid #aa98df;padding-left:1rem}figure{margin:1.3em 0}[data-study-flow]{display:flex;flex-wrap:wrap;gap:1rem;list-style:none;padding:0}[data-study-flow] li{padding:.35em .6em;background:#eeeafa;border-radius:.3em}";
  page.head.append(style);
  page.body.append(textBlock("h1", title || "Untitled document"));
  const content = document.createElement("div"); content.innerHTML = safeStudyHtml(html);
  // Relative lesson and illustration links point back to the original classroom in an exported file.
  for (const el of content.querySelectorAll<HTMLElement>("[src],[href]")) {
    const attribute = el.hasAttribute("src") ? "src" : "href";
    const value = el.getAttribute(attribute) ?? "";
    if (value.startsWith("/")) el.setAttribute(attribute, new URL(value, window.location.origin).href);
  }
  page.body.append(content);
  return "<!doctype html>\n" + page.documentElement.outerHTML;
}
