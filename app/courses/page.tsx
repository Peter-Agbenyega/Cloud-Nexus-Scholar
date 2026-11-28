import { ProgramCourseGroups } from "@/components/program-course-groups";
import { getPrograms } from "@/lib/programs";

export default function CoursesPage() {
  const programs = getPrograms();
  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-semibold text-text">Course catalog</h1>
      <ProgramCourseGroups programs={programs} />
    </div>
  );
}
