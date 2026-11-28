import type { Metadata } from "next";
import { LearningStudio } from "@/components/LearningStudio";
import "./studio.css";

export const metadata: Metadata = {
  title: "Learning studio · Cloud Nexus Scholar",
  description: "Write a study document, ask your coach, and collect useful diagrams, videos, and references.",
};

export default function HomePage() {
  return <LearningStudio />;
}
