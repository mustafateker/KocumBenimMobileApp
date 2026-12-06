import { StudyPlanView } from '@/features/study-plan/study-plan-view';
import { useStudent } from '@/lib/session';

export default function StudentStudyPlanTab() {
  const student = useStudent();
  return <StudyPlanView student={student} asTab />;
}
