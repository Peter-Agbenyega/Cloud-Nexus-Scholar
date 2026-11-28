import { notFound } from "next/navigation";

import Link from "next/link";
import { ProfessorModeTracker } from "@/components/professor-mode-tracker";
import { QuizScoreTracker } from "@/components/quiz-score-tracker";
import { TopicLessonShell } from "@/components/topic-lesson-shell";
import { getTopicPosition } from "@/lib/course-helpers";
import { getCourseBySlug, getTopicBySlug } from "@/lib/programs";

type TopicLessonPageProps = {
  params: Promise<{
    courseSlug: string;
    topicSlug: string;
  }>;
};

export default async function TopicLessonPage({ params }: TopicLessonPageProps) {
  const { courseSlug, topicSlug } = await params;
  const course = getCourseBySlug(courseSlug);
  const topic = getTopicBySlug(courseSlug, topicSlug);

  if (!course || !topic) {
    notFound();
  }

  const topicPosition = getTopicPosition(course, topic.slug);

  if (!topicPosition) {
    notFound();
  }

  return (
    <div className="space-y-8">
      <Link href={{ pathname: "/create", query: { topic: topic.title } }} className="inline-block rounded-full bg-accent px-5 py-2 font-semibold text-slate-950">Study this topic in a document</Link>
      <TopicLessonShell course={course} topic={topic} topicPosition={topicPosition} />

      <div className="grid gap-6 lg:grid-cols-2">
        <ProfessorModeTracker courseCode={course.code} topicTitle={topic.title} />
        <QuizScoreTracker courseCode={course.code} topicTitle={topic.title} />
      </div>
    </div>
  );
}
