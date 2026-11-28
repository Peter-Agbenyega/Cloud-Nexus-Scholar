import { describe, expect, it } from "vitest";
import { enrichStudyAnswer, offlineStudyAnswer, searchStudyResources } from "@/lib/studio-learning";
import lessons from "@/lib/revision-lessons.json";

describe("saved learning material", () => {
  it.each(["what is kubenetes", "K8s", "What is KUBERNETES?", "explain kubernetes like I am 12"])("answers %s as a Kubernetes question", query => {
    const result = offlineStudyAnswer(query, "simple");
    expect(result?.answer).toContain("Kubernetes");
    expect(result?.image?.url).toBe("/learning/kubernetes.svg");
    expect(result?.resources[0].url).toBe("https://learn.microsoft.com/en-us/shows/azure-videos/how-kubernetes-works");
  });

  it("provides a different professional explanation", () => {
    const simple = offlineStudyAnswer("What is Kubernetes?", "simple");
    const pro = offlineStudyAnswer("What is Kubernetes?", "professional");
    expect(pro?.answer).toContain("scheduler");
    expect(pro?.answer).not.toBe(simple?.answer);
  });

  it("keeps a live answer intact while attaching the verified video and illustration", () => {
    const result = enrichStudyAnswer({answer:"The live answer",resources:[],steps:[],practice:"Try this"}, "what is kubenetes");
    expect(result.answer).toBe("The live answer");
    expect(result.resources.some(link => link.title.startsWith("Watch"))).toBe(true);
    expect(result.image?.alt).toContain("Pod");
  });

  it("does not invent explanations for unrelated or more specific questions", () => {
    expect(offlineStudyAnswer("interpret a Petrarchan sonnet", "simple", lessons[0].id)).toBeNull();
    expect(offlineStudyAnswer("How should Kubernetes handle CSI volume expansion failures?", "professional")).toBeNull();
    expect(searchStudyResources("unrelatedastrologytopic")).toEqual([]);
  });

  it("opens a selected study lesson for a contextual prompt or an exact lesson name", () => {
    const lesson = lessons[0];
    expect(offlineStudyAnswer("Explain this lesson", "professional", lesson.id)?.answer).toBe(lesson.explain);
    expect(offlineStudyAnswer(lesson.title, "simple")?.practice).toBe(lesson.practice);
    expect(offlineStudyAnswer(lesson.question, "simple")?.answer).toBe(lesson.answer);
  });

  it("can explain the course and subtopic labels from the existing Unit 1 page", () => {
    expect(offlineStudyAnswer("Fundamentals of Cloud Computing", "simple")?.answer).toContain("Cloud computing");
    expect(offlineStudyAnswer("Cloud Service Models: IaaS, PaaS, SaaS", "professional")?.image?.url).toBe("/learning/cloud-service-models.svg");
  });

  it("ranks the specific topic before broad cloud resources", () => {
    expect(searchStudyResources("kubenetes videos")[0].title).toContain("Kubernetes");
    expect(searchStudyResources("AWS S3 bucket")[0].title).toContain("S3");
    expect(offlineStudyAnswer("what is cloud computing", "simple")?.answer).toContain("Cloud computing");
  });
});
