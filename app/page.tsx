import type { Metadata } from "next";
import { Classroom } from "@/components/Classroom";
import lessons from "@/lib/revision-lessons.json";
import "./classroom.css";

export const metadata: Metadata = {
  title: "My classroom · Cloud Nexus Scholar",
  description: "Study cloud computing and cybersecurity, ask your coach, and review one lesson at a time.",
};

export default function HomePage() {
  const catalog = lessons.map(({ id, track, course, title, explain, question, answer }) => ({
    id, track, course, title, question, answer,
    introduction: explain.split("\n")[0].match(/^.*?[.!?](?=\s|$)/)?.[0] || explain.split("\n")[0],
  }));
  return <Classroom catalog={catalog} />;
}
