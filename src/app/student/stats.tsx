import { StatsContent } from '@/app/stats';
import { useStudent } from '@/lib/session';

/** Odak modu alt barındaki "İstatistiklerim" sekmesi. */
export default function StudentStatsTab() {
  const student = useStudent();
  return <StatsContent student={student} asTab />;
}
