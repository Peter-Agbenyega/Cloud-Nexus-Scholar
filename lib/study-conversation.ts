import type { StudyAnswer } from "./studio-learning";
import type { StudyConversationTurn as Turn } from "./study-document-store";

export function isStudyAnswer(value: unknown): value is StudyAnswer {
  if (!value || typeof value !== "object") return false;
  const data = value as Partial<StudyAnswer>;
  const strings = (v: unknown): v is string[] => Array.isArray(v) && v.every(item => typeof item === "string");
  return typeof data.answer === "string" && typeof data.practice === "string" && strings(data.steps) &&
    Array.isArray(data.resources) && data.resources.every(link => link && typeof link.title === "string" && typeof link.url === "string") &&
    (!data.diagram || (typeof data.diagram.title === "string" && strings(data.diagram.steps))) &&
    (!data.image || (typeof data.image.alt === "string" && typeof data.image.url === "string"));
}

export function isStudyTurn(value: unknown): value is Turn {
  if (!value || typeof value !== "object") return false;
  const turn = value as Partial<Turn>;
  return typeof turn.question === "string" && (turn.level === "simple" || turn.level === "professional") &&
    (turn.origin === "library" || turn.origin === "live") && isStudyAnswer(turn.answer);
}

const common = new Set(("a an the and or about could should what when where which would have from with does some long again " +
  "more give show explain please compare difference between that this them their they earlier prior previous " +
  "first second third fourth fifth one two three four five step steps example question answer examples another " +
  "last back return revisit recall tell mean here there mentioned learn describe detail details worked work how " +
  "into only also topic document conversation original remember remind thinking think meaning help").split(/\s+/));

function keywords(text: string) {
  return new Set((text.toLowerCase().match(/[\p{L}][\p{L}\d-]{2,}/gu) || []).filter(word => !common.has(word)));
}

function referencedTurn(turns: Turn[], question: string) {
  const reference = /\b(?:question|answer|exchange|message|turn)\s*(?:number\s*|#\s*)?(\d{1,6})\b/i.exec(question);
  if (reference) {
    const index = Number(reference[1]) - 1;
    const quizItem = /\b(?:quiz|exam|exercise|worksheet)\b/i.test(question) && !/\b(?:earlier|back|conversation|document|previous)\b/i.test(question);
    if (!quizItem && index >= 0 && index < turns.length) return index;
  }
  const terms = keywords(question);
  if (!terms.size) return -1;
  const hits = turns.map(turn => Array.from(keywords(turn.question)).filter(word => terms.has(word)));
  const counts = new Map<string, number>();
  for (const words of hits) for (const word of words) counts.set(word, (counts.get(word) || 0) + 1);

  let best = -1, bestScore = 0;
  hits.forEach((words, index) => {
    // Prefer the latest equally good match. Frequent classroom words do not identify a specific exchange.
    const significant = words.filter(word => counts.get(word)! <= Math.max(2, turns.length / 4));
    const score = significant.reduce((sum, word) => sum + 1 / counts.get(word)!, 0);
    const distinctive = significant.length >= 2 || significant.some(word => word.length >= 4 && counts.get(word)! <= 2);
    if (distinctive && score >= bestScore) { best = index; bestScore = score; }
  });
  return best;
}

function messages(turn: Turn, index: number, referenced: boolean) {
  const { answer, steps, practice, diagram, image, resources } = turn.answer;
  const details = [
    ...steps.map((step, index) => (index + 1) + ". " + step),
    practice && "Practice: " + practice,
    diagram && diagram.title + ": " + diagram.steps.join(" → "),
    image?.alt,
    ...resources.map(resource => resource.title + " " + resource.url),
  ].filter(Boolean).join("\n").slice(0,8000);
  const location = referenced ? "[Earlier answer to saved question " + (index + 1) + "]\n" : "";
  const room = 16000 - location.length - details.length - 2;
  const body = answer.length <= room ? answer : answer.slice(0,room-1) + "…";
  return [{role:"user", content:turn.question.slice(0,8000)}, {role:"assistant", content:location + [body, details].filter(Boolean).join("\n\n")}];
}

export function conversationHistory(turns: Turn[], question: string) {
  if (!turns.length) return [];
  const anchor = referencedTurn(turns, question);
  const selected = new Map<number, ReturnType<typeof messages>>();
  let remaining = 64000;
  function include(index: number) {
    if (index < 0 || selected.has(index) || selected.size >= 16) return;
    const pair = messages(turns[index], index, index === anchor);
    const size = pair[0].content.length + pair[1].content.length;
    if (size <= remaining) {
      selected.set(index, pair);
      remaining -= size;
    }
  }
  include(turns.length - 1);
  include(anchor);
  include(0);
  for (let i = turns.length - 2; i >= 0 && selected.size < 16 && remaining > 0; i--) include(i);
  return [...selected.entries()].sort(([a], [b]) => a - b).flatMap(([, pair]) => pair);
}
