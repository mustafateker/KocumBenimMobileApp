import AsyncStorage from '@react-native-async-storage/async-storage';

import { PROFILE_QUESTION_STEPS, type ProfileQuestionKey } from '@/features/onboarding/data';
import { getCurriculumProgress } from '@/lib/api';
import { parseGradeNumber, type CurriculumProgressMap } from '@/lib/maarif-curriculum';
import { isNoExamStudent } from '@/lib/student-mode';
import { toDateKey } from '@/lib/study-plan';
import type { Student } from '@/lib/types';
import { isMezunStudent, isYksStudent, loadYksProgress, type YksProgress } from '@/lib/yks-curriculum';

/**
 * Kayıt kısa tutulur (ad, sınıf, günlük süre); hedef, meslek, konu durumu gibi
 * sorular uygulama açıldıkça birer birer sorulur. Bu modül hangi sorunun
 * cevaplanmadığını ve ne zaman sorulabileceğini belirler.
 */

/** Profilde "Sıradaki: …" diye gösterilen kısa adlar. */
export const PROFILE_QUESTION_LABEL: Record<ProfileQuestionKey, string> = {
  yksTopics: 'TYT ve AYT konuların',
  currentTopics: 'Okulda geldiğin konular',
  goal: 'En büyük hedefin',
  highSchool: 'Hedef lisen',
  university: 'Hedef üniversiten',
  department: 'Hedef bölümün',
  career: 'Hayalindeki meslek',
  disciplineMeaning: 'Disiplin anlayışın',
  motivation: 'Motivasyon kaynakların',
  commitmentDuration: 'Çalışma kararlılığın',
};

/** Sınava hazırlanmayan kullanıcıya sorulanlar: hedef ve çalışma alışkanlığı. */
const NO_EXAM_QUESTIONS = new Set<ProfileQuestionKey>(['goal', 'disciplineMeaning', 'motivation', 'commitmentDuration']);

/** Bir günde kendiliğinden açılan en fazla soru. */
export const MAX_AUTO_QUESTIONS_PER_DAY = 2;
/** Bu kadar "Şimdi değil" denen soru kendiliğinden açılmaz; profilden cevaplanabilir. */
export const MAX_QUESTION_SKIPS = 3;
/** Soğuk açılış ve öne gelme üst üste denk gelse bile iki soru art arda açılmasın. */
const MIN_AUTO_GAP_MS = 10 * 60 * 1000;

export type ProfileQuestionState = {
  /** Boş bırakılarak da kaydedilebilen (konu işaretleme) ya da bu cihazda cevaplanan sorular. */
  answered: ProfileQuestionKey[];
  /** Soru başına "Şimdi değil" sayısı. */
  skips: Partial<Record<ProfileQuestionKey, number>>;
  /** Kendiliğinden açılan soruların günlük sayacı ('YYYY-MM-DD'). */
  day: string | null;
  shownToday: number;
  lastShownAt: number | null;
};

export const EMPTY_PROFILE_QUESTION_STATE: ProfileQuestionState = {
  answered: [],
  skips: {},
  day: null,
  shownToday: 0,
  lastShownAt: null,
};

/** Cihazda tutulan ve sunucudan gelen her şey: soruların cevaplanıp cevaplanmadığına buradan bakılır. */
export type ProfileQuestionContext = {
  student: Student;
  curriculumProgress: CurriculumProgressMap;
  yksProgress: YksProgress | null;
  state: ProfileQuestionState;
};

export function isProfileQuestionKey(value: unknown): value is ProfileQuestionKey {
  return typeof value === 'string' && (PROFILE_QUESTION_STEPS as string[]).includes(value);
}

/** Öğrencinin sınıfına uyan sorular, soruluş sırasıyla. */
export function getApplicableQuestions(student: Pick<Student, 'grade'>): ProfileQuestionKey[] {
  // Sınava ya da okul derslerine çalışmayan kullanıcıya konu, okul ve meslek soruları sorulmaz.
  if (isNoExamStudent(student.grade)) {
    return PROFILE_QUESTION_STEPS.filter((key) => NO_EXAM_QUESTIONS.has(key));
  }
  const gradeNo = parseGradeNumber(student.grade);
  const mezun = isMezunStudent(student.grade);
  const yks = isYksStudent(student.grade);
  return PROFILE_QUESTION_STEPS.filter((key) => {
    switch (key) {
      case 'yksTopics':
        return yks;
      case 'currentTopics':
        return !mezun;
      case 'highSchool':
        return gradeNo <= 8;
      case 'university':
      case 'department':
        return gradeNo >= 9;
      default:
        return true;
    }
  });
}

function hasText(value?: string | null): boolean {
  return Boolean(value && value.trim());
}

export function isQuestionAnswered(key: ProfileQuestionKey, ctx: ProfileQuestionContext): boolean {
  if (ctx.state.answered.includes(key)) return true;
  const s = ctx.student;
  switch (key) {
    case 'yksTopics': {
      const yks = ctx.yksProgress;
      return Boolean(yks && (yks.alan !== null || Object.values(yks.completed).some((list) => list.length > 0)));
    }
    case 'currentTopics':
      return Object.values(ctx.curriculumProgress).some((topic) => hasText(topic));
    case 'goal':
      return hasText(s.goal);
    case 'career':
      return hasText(s.career);
    case 'highSchool':
      return hasText(s.targetHighSchool);
    case 'university':
      return hasText(s.targetUniversity);
    case 'department':
      return hasText(s.targetDepartment);
    case 'disciplineMeaning':
      return (s.disciplineMeaning ?? []).length > 0;
    case 'motivation':
      return (s.motivationSources ?? []).length > 0;
    case 'commitmentDuration':
      return hasText(s.commitmentDuration);
  }
}

export function getPendingQuestions(ctx: ProfileQuestionContext): ProfileQuestionKey[] {
  return getApplicableQuestions(ctx.student).filter((key) => !isQuestionAnswered(key, ctx));
}

export function getProfileCompletion(ctx: ProfileQuestionContext): {
  done: number;
  total: number;
  pending: ProfileQuestionKey[];
} {
  const total = getApplicableQuestions(ctx.student).length;
  const pending = getPendingQuestions(ctx);
  return { done: total - pending.length, total, pending };
}

/**
 * Uygulama açılışında sorulacak soru; günlük sınır dolduysa ya da az önce soru
 * açıldıysa null. Az geçilen soru öne alınır ki aynı soru üst üste gelmesin.
 */
export function pickAutoQuestion(ctx: ProfileQuestionContext, now: number = Date.now()): ProfileQuestionKey | null {
  const { state } = ctx;
  const shownToday = state.day === toDateKey(new Date(now)) ? state.shownToday : 0;
  if (shownToday >= MAX_AUTO_QUESTIONS_PER_DAY) return null;
  if (state.lastShownAt !== null && now - state.lastShownAt < MIN_AUTO_GAP_MS) return null;
  const skipsOf = (key: ProfileQuestionKey) => state.skips[key] ?? 0;
  const candidates = getPendingQuestions(ctx).filter((key) => skipsOf(key) < MAX_QUESTION_SKIPS);
  // Array.prototype.sort kararlıdır: eşit geçilenler soruluş sırasını korur.
  return candidates.sort((a, b) => skipsOf(a) - skipsOf(b))[0] ?? null;
}

// --- Cihazda saklama (öğrenci başına) ---

const PROFILE_QUESTIONS_KEY = 'kocumbenim.profileQuestions.v1';

function storageSlot(studentId?: number | null): string {
  return studentId ? String(studentId) : 'default';
}

function sanitizeState(raw: unknown): ProfileQuestionState {
  if (!raw || typeof raw !== 'object') return EMPTY_PROFILE_QUESTION_STATE;
  const r = raw as Partial<ProfileQuestionState>;
  const skips: ProfileQuestionState['skips'] = {};
  if (r.skips && typeof r.skips === 'object') {
    for (const [key, count] of Object.entries(r.skips)) {
      if (isProfileQuestionKey(key) && typeof count === 'number' && count > 0) skips[key] = count;
    }
  }
  return {
    answered: Array.isArray(r.answered) ? r.answered.filter(isProfileQuestionKey) : [],
    skips,
    day: typeof r.day === 'string' ? r.day : null,
    shownToday: typeof r.shownToday === 'number' ? r.shownToday : 0,
    lastShownAt: typeof r.lastShownAt === 'number' ? r.lastShownAt : null,
  };
}

export async function loadProfileQuestionState(studentId?: number | null): Promise<ProfileQuestionState> {
  try {
    const raw = await AsyncStorage.getItem(PROFILE_QUESTIONS_KEY);
    return sanitizeState(raw ? JSON.parse(raw)?.[storageSlot(studentId)] : null);
  } catch {
    return EMPTY_PROFILE_QUESTION_STATE;
  }
}

async function updateProfileQuestionState(
  studentId: number | null | undefined,
  fn: (state: ProfileQuestionState) => ProfileQuestionState
): Promise<ProfileQuestionState> {
  let all: Record<string, unknown> = {};
  try {
    const raw = await AsyncStorage.getItem(PROFILE_QUESTIONS_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === 'object') all = parsed;
  } catch {
    // bozuk kayıt: sıfırdan yaz
  }
  const slot = storageSlot(studentId);
  const next = fn(sanitizeState(all[slot]));
  all[slot] = next;
  try {
    await AsyncStorage.setItem(PROFILE_QUESTIONS_KEY, JSON.stringify(all));
  } catch {
    // yazılamazsa bu açılışta yeniden sorulabilir; akışı bozmaz
  }
  return next;
}

export function recordAutoQuestionShown(studentId: number, now: number = Date.now()) {
  return updateProfileQuestionState(studentId, (s) => {
    const today = toDateKey(new Date(now));
    return { ...s, day: today, shownToday: s.day === today ? s.shownToday + 1 : 1, lastShownAt: now };
  });
}

export function recordQuestionSkipped(studentId: number, key: ProfileQuestionKey) {
  return updateProfileQuestionState(studentId, (s) => ({
    ...s,
    skips: { ...s.skips, [key]: (s.skips[key] ?? 0) + 1 },
  }));
}

export function recordQuestionAnswered(studentId: number, key: ProfileQuestionKey) {
  return updateProfileQuestionState(studentId, (s) =>
    s.answered.includes(key) ? s : { ...s, answered: [...s.answered, key] }
  );
}

/** Soruların cevaplanıp cevaplanmadığını anlamak için cihazdaki konu ve YKS işaretlerini de okur. */
export async function loadProfileQuestionContext(student: Student): Promise<ProfileQuestionContext> {
  const [curriculumProgress, yksProgress, state] = await Promise.all([
    getCurriculumProgress(student).catch(() => student.curriculumProgress ?? {}),
    isYksStudent(student.grade) ? loadYksProgress(student.id) : Promise.resolve(null),
    loadProfileQuestionState(student.id),
  ]);
  return { student, curriculumProgress, yksProgress, state };
}
