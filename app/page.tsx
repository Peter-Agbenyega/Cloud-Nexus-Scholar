import type { Metadata } from "next";
import { GuidedNotebook } from "@/components/GuidedNotebook";
import { LearningStudio } from "@/components/LearningStudio";
import "./studio.css";
import "./guided-notebook.css";

export const metadata: Metadata = {
  title: "My classroom · Cloud Nexus Scholar",
  description: "Open your notebook, return to your lesson, and study with your tutor.",
};

type PageQuery = Record<string, string | string[] | undefined>;

export default async function HomePage({ searchParams }: { searchParams: Promise<PageQuery> }) {
  const query = await searchParams;
  const isDocument = query.view === "documents" || ["q", "topic", "from", "lesson"].some(key => key in query);
  return isDocument ? <LearningStudio /> : <GuidedNotebook />;
}
