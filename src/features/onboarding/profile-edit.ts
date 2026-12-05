import { DAILY_HOURS, PROFILE_QUESTION_STEPS, type ProfileQuestionKey } from '@/features/onboarding/data';
import { parseGradeNumber } from '@/lib/maarif-curriculum';
import { gradeDisplayLabel, isNoExamStudent } from '@/lib/student-mode';
import type { ProfileAnswersInput, ProfileEditInput, Student } from '@/lib/types';

/**
 * Profil cevaplarının ortak mantığı: kayıttan sonra tek tek sorulan sorular
 * (profile-question.tsx) ve profildeki "Profilimi Düzenle" ekranı aynı alanları
 * aynı kurallarla kaydeder.
 */

/** Metin ya da seçimle cevaplanan profil soruları (konu işaretleme hariç). */
export type AnswerKey = Exclude<ProfileQuestionKey, 'yksTopics' | 'currentTopics'>;

export type AnswerDraft = {
  goal: string;
  career: string;
  highSchool: string;
  university: string;
  department: string;
  disciplineMeaning: string[];
  motivation: string[];
  commitmentDuration: string;
};

const ANSWER_KEYS = PROFILE_QUESTION_STEPS.filter(
  (key): key is AnswerKey => key !== 'yksTopics' && key !== 'currentTopics'
);

export function isAnswerKey(value: unknown): value is AnswerKey {
  return typeof value === 'string' && (ANSWER_KEYS as string[]).includes(value);
}

export function answerDraftFromStudent(s: Student): AnswerDraft {
  return {
    goal: s.goal ?? '',
    career: s.career ?? '',
    highSchool: s.targetHighSchool ?? '',
    university: s.targetUniversity ?? '',
    department: s.targetDepartment ?? '',
    disciplineMeaning: s.disciplineMeaning ?? [],
    motivation: s.motivationSources ?? [],
    commitmentDuration: s.commitmentDuration ?? '',
  };
}

export function isAnswerValid(key: AnswerKey, d: AnswerDraft): boolean {
  switch (key) {
    case 'goal':
    case 'career':
    case 'highSchool':
    case 'university':
    case 'department':
      return d[key].trim().length > 0;
    case 'disciplineMeaning':
    case 'motivation':
      return d[key].length > 0;
    case 'commitmentDuration':
      return d.commitmentDuration !== '';
  }
}

/** Sunucuya giden tek alanlık güncelleme; sınırlar eski İlk Kurulum ile aynı. */
export function answerPatch(key: AnswerKey, d: AnswerDraft): ProfileAnswersInput {
  switch (key) {
    case 'goal':
      return { goal: d.goal.trim().slice(0, 200) };
    case 'career':
      return { career: d.career.trim().slice(0, 200) };
    case 'highSchool':
      return { targetHighSchool: d.highSchool.trim().slice(0, 200) };
    case 'university':
      return { targetUniversity: d.university.trim().slice(0, 200) };
    case 'department':
      return { targetDepartment: d.department.trim().slice(0, 200) };
    case 'disciplineMeaning':
      return { disciplineMeaning: d.disciplineMeaning.slice(0, 20) };
    case 'motivation':
      return { motivationSources: d.motivation.slice(0, 20) };
    case 'commitmentDuration':
      return { commitmentDuration: d.commitmentDuration.slice(0, 100) };
  }
}

// --- Profilimi Düzenle ---

/** Profilden değiştirilebilen bilgiler: İlk Kurulum'dakiler ve sonradan sorulan cevaplar. */
export type EditableField = 'name' | 'grade' | 'dailyHours' | AnswerKey;

export type EditDraft = AnswerDraft & {
  firstName: string;
  lastName: string;
  grade: string;
  dailyHours: string;
};

export const EDITABLE_FIELD_LABEL: Record<EditableField, string> = {
  name: 'Ad Soyad',
  grade: 'Sınıf',
  dailyHours: 'Günlük çalışma süresi',
  commitmentDuration: 'Çalışma kararlılığım',
  goal: 'En büyük hedefim',
  career: 'Hayalimdeki meslek',
  highSchool: 'Hedef lisem',
  university: 'Hedef üniversitem',
  department: 'Hedef bölümüm',
  disciplineMeaning: 'Disiplin anlayışım',
  motivation: 'Motivasyon kaynaklarım',
};

export function isEditableField(value: unknown): value is EditableField {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(EDITABLE_FIELD_LABEL, value);
}

export type ProfileEditSection = { title: string; fields: EditableField[] };

/** Düzenleme ekranındaki bölümler; okul hedefleri sınıfa göre (profil kartlarıyla aynı kural). */
export function profileEditSections(grade: string | null | undefined): ProfileEditSection[] {
  const targets: EditableField[] = isNoExamStudent(grade)
    ? []
    : parseGradeNumber(grade) <= 8
      ? ['highSchool']
      : ['university', 'department'];
  return [
    { title: 'Kişisel Bilgiler', fields: ['name', 'grade'] },
    { title: 'Hedeflerim', fields: ['goal', ...targets, 'career'] },
    { title: 'Çalışma Düzenim', fields: ['dailyHours', 'commitmentDuration'] },
    { title: 'Çalışma Pusulam', fields: ['disciplineMeaning', 'motivation'] },
  ];
}

function collapseSpaces(value: string): string {
  return value.trim().split(/\s+/).filter(Boolean).join(' ');
}

/**
 * Kayıtlı adı ad ve soyad diye ayırır (sunucudaki `_split_full_name` ile aynı):
 * İlk Kurulum `name` alanına tam adı, `surname` alanına soyadı yazar.
 */
export function splitStudentName(s: Pick<Student, 'name' | 'surname'>): { firstName: string; lastName: string } {
  const name = collapseSpaces(s.name ?? '');
  const surname = collapseSpaces(s.surname ?? '');
  if (surname) {
    if (name.endsWith(` ${surname}`)) {
      return { firstName: name.slice(0, -surname.length).trim(), lastName: surname };
    }
    return { firstName: name, lastName: surname };
  }
  const parts = name.split(' ').filter(Boolean);
  if (parts.length < 2) return { firstName: name, lastName: '' };
  return { firstName: parts.slice(0, -1).join(' '), lastName: parts[parts.length - 1] };
}

export function editDraftFromStudent(s: Student): EditDraft {
  return {
    ...answerDraftFromStudent(s),
    ...splitStudentName(s),
    grade: s.grade ?? '',
    // Eski kayıtlardaki "2 saat" gibi değerler yeni aralıklarda seçili görünmez; öğrenci yeniden seçer.
    dailyHours: s.dailyHours ?? '',
  };
}

export function isEditValid(field: EditableField, d: EditDraft): boolean {
  switch (field) {
    case 'name':
      return collapseSpaces(d.firstName).length > 0 && collapseSpaces(d.lastName).length > 0;
    case 'grade':
      return d.grade.trim().length > 0;
    case 'dailyHours':
      return DAILY_HOURS.includes(d.dailyHours);
    default:
      return isAnswerValid(field, d);
  }
}

/** Sunucuya giden güncelleme; ad, sınıf ve süre sınırları İlk Kurulum ile aynı. */
export function editPatch(field: EditableField, d: EditDraft): ProfileEditInput {
  switch (field) {
    case 'name':
      return {
        firstName: collapseSpaces(d.firstName).slice(0, 60).trim(),
        lastName: collapseSpaces(d.lastName).slice(0, 60).trim(),
      };
    case 'grade':
      return { grade: d.grade.trim().slice(0, 40) };
    case 'dailyHours':
      return { dailyHours: d.dailyHours.slice(0, 40) };
    default:
      return answerPatch(field, d);
  }
}

/** Değişiklik yoksa "Kaydet" istek atmadan kapatır. */
export function hasEditChanges(field: EditableField, initial: EditDraft, draft: EditDraft): boolean {
  return JSON.stringify(editPatch(field, draft)) !== JSON.stringify(editPatch(field, initial));
}

function normalizeAnswer(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean);
  if (typeof value === 'string') return value.trim();
  return value ?? '';
}

/**
 * Sunucu bilmediği alanları hata vermeden yok sayar (eski sürüm). Kaydedilen
 * bilginin dönen öğrencide gerçekten göründüğünü doğrular ki değişiklik sessizce kaybolmasın.
 */
export function isPatchApplied(patch: ProfileEditInput, s: Student): boolean {
  const { firstName, lastName, ...rest } = patch;
  if (firstName !== undefined && lastName !== undefined) {
    const expectedName = collapseSpaces(`${firstName} ${lastName}`);
    if (collapseSpaces(s.name ?? '') !== expectedName) return false;
    if (normalizeAnswer(s.surname) !== normalizeAnswer(lastName)) return false;
  }
  return (Object.keys(rest) as (keyof typeof rest)[]).every(
    (key) => JSON.stringify(normalizeAnswer(s[key])) === JSON.stringify(normalizeAnswer(rest[key]))
  );
}

/** Düzenleme listesinde alanın altında görünen değer; boşsa null. */
export function fieldDisplayValue(field: EditableField, s: Student): string | null {
  const text = (value?: string | null) => (value && value.trim() ? value.trim() : null);
  const list = (values?: string[] | null) => (values && values.length > 0 ? values.join(', ') : null);
  switch (field) {
    case 'name': {
      const { firstName, lastName } = splitStudentName(s);
      return text(`${firstName} ${lastName}`);
    }
    case 'grade':
      return gradeDisplayLabel(s.grade);
    case 'dailyHours':
      return text(s.dailyHours);
    case 'commitmentDuration':
      return text(s.commitmentDuration);
    case 'goal':
      return text(s.goal);
    case 'career':
      return text(s.career);
    case 'highSchool':
      return text(s.targetHighSchool);
    case 'university':
      return text(s.targetUniversity);
    case 'department':
      return text(s.targetDepartment);
    case 'disciplineMeaning':
      return list(s.disciplineMeaning);
    case 'motivation':
      return list(s.motivationSources);
  }
}
