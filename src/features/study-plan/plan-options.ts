import { getCurriculumSubjectsForGrade, getFlatTopicsForSubject, parseGradeNumber } from '@/lib/maarif-curriculum';
import { isNoExamStudent } from '@/lib/student-mode';
import { PLAN_CATEGORIES, type PlanExam, type PlanKind } from '@/lib/study-plan';
import {
  getYksSubjectTopics,
  getYksSubjects,
  isMezunStudent,
  isYksStudent,
  yksSubjectLabel,
  type YksAlan,
} from '@/lib/yks-curriculum';

export type PlanSubjectOption = { label: string; topics: string[] };
export type PlanSubjectGroup = { key: string; label: string; options: PlanSubjectOption[] };

/** Plan oluştururken öğrenciye sunulanlar; sınıfına göre değişir. */
export type PlanFormOptions = {
  categories: PlanKind[];
  /** Ders açılır listesi: TYT, AYT, Okul Dersleri bölümleri. */
  subjectGroups: PlanSubjectGroup[];
  /** Tam deneme seçenekleri: 12. sınıf ve mezun TYT/AYT, 8. sınıf LGS, ara sınıflar yok. */
  examChoices: PlanExam[];
};

export function buildPlanFormOptions(grade: string | null | undefined, alan: YksAlan): PlanFormOptions {
  // Sınava ya da okul derslerine çalışmayan kullanıcı yalnızca kişisel pomodoro planlar.
  if (isNoExamStudent(grade)) {
    return { categories: ['pomodoro'], subjectGroups: [], examChoices: [] };
  }

  const gradeValue = grade ?? '8. Sınıf';
  const school: PlanSubjectGroup = {
    key: 'school',
    label: 'Okul Dersleri',
    options: getCurriculumSubjectsForGrade(gradeValue).map((s) => ({
      label: s.name,
      topics: getFlatTopicsForSubject(gradeValue, s.name).map((t) => t.topic),
    })),
  };

  if (!isYksStudent(grade)) {
    return {
      categories: PLAN_CATEGORIES,
      subjectGroups: [school],
      examChoices: parseGradeNumber(grade) === 8 ? ['lgs'] : [],
    };
  }

  const toOptions = (exam: 'tyt' | 'ayt') =>
    getYksSubjects(exam, alan).map((s) => ({ label: yksSubjectLabel(s), topics: getYksSubjectTopics(s) }));
  const yksGroups: PlanSubjectGroup[] = [
    { key: 'tyt', label: 'TYT', options: toOptions('tyt') },
    { key: 'ayt', label: 'AYT', options: toOptions('ayt') },
  ];
  return {
    categories: PLAN_CATEGORIES,
    // Mezun okulda ders görmez; ona yalnızca TYT/AYT dersleri gelir.
    subjectGroups: isMezunStudent(grade) ? yksGroups : [...yksGroups, school],
    examChoices: ['tyt', 'ayt'],
  };
}

export function topicsForSubject(groups: PlanSubjectGroup[], subject: string | null): string[] {
  if (!subject) return [];
  for (const group of groups) {
    const found = group.options.find((o) => o.label === subject);
    if (found) return found.topics;
  }
  return [];
}
