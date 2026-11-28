import type { Metadata } from "next";
import lessons from "@/lib/revision-lessons.json";
import { RevisionReader } from "./revision-reader";

export const metadata: Metadata = {
  title: "Revision library · Cloud Nexus Scholar",
  description: "Review cloud computing, cybersecurity, and independent study through examples and recall questions.",
};

export default function RevisionPage() {
  return <RevisionReader lessons={lessons} />;
}
