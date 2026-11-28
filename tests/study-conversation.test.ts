import { conversationHistory } from "@/lib/study-conversation";
import type { StudyConversationTurn } from "@/lib/study-document-store";

const turns: StudyConversationTurn[] = Array.from({length:30}, (_,index) => ({
  question: index === 3 ? "How does envelope encryption use a KMS key?" : "Daily revision " + (index + 1),
  level:"simple", origin:"live", answer:{answer:"Answer for exchange " + (index+1),steps:[],practice:"",resources:[]},
}));

it.each(["Go back to question 4 and give me a new example.", "Why did the envelope encryption example need a key?"])("recalls a distant exchange for %s", question => {
  const result = conversationHistory(turns,question);
  expect(result.length).toBe(32);
  expect(result[0].content).toBe(turns[0].question);
  expect(result.at(-2)?.content).toBe(turns.at(-1)?.question);
  const old = result.findIndex(message => message.content === turns[3].question);
  expect(old).toBeGreaterThan(0);
  expect(result[old+1].content).toContain("[Earlier answer to saved question 4]");
});

it("keeps generic step requests on the current answer", () => {
  const result = conversationHistory(turns,"Explain step two");
  expect(result.at(-2)?.content).toBe(turns.at(-1)?.question);
  expect(result.some(message => message.content === turns[3].question)).toBe(false);
  expect(result.some(message => message.content.includes("[Earlier answer"))).toBe(false);
});

it("retains a referenced exchange and the latest answer within both limits for long replies", () => {
  const long = turns.map(turn => ({...turn, question:turn.question + "x".repeat(7500), answer:{...turn.answer,answer:"word ".repeat(8000)}}));
  const result = conversationHistory(long,"Go back to answer #4.");
  expect(result.some(message => message.content === long[3].question)).toBe(true);
  expect(result.at(-2)?.content).toBe(long.at(-1)?.question);
  expect(result.every(message => message.content.length <= 16000)).toBe(true);
  expect(result.reduce((sum, message)=>sum+message.content.length,0)).toBeLessThanOrEqual(64000);
});
