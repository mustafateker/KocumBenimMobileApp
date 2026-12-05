import { foldTurkish } from './maarif-curriculum';

/**
 * "Bir Sınava Hazırlanmıyorum" seçen kullanıcının sınıf değeri; sunucuya da bu
 * metin gider. Bu kullanıcı sınava ya da okul derslerine değil, kendi günlük
 * çalışmalarına pomodoro ile çalışır: ona sınav, deneme, okul dersi ve özel
 * ders ekranları gösterilmez; pomodoro ve çalışma planı açık kalır.
 */
export const NO_EXAM_GRADE = 'Sınava Hazırlanmıyorum';

export function isNoExamStudent(gradeRaw?: string | number | null): boolean {
  if (typeof gradeRaw !== 'string') return false;
  return foldTurkish(gradeRaw).includes('hazirlanmiyor');
}

/** Profil rozetinde ve koç ekranında sınıf yerine gösterilen ad. */
export function gradeDisplayLabel(gradeRaw?: string | null): string | null {
  if (!gradeRaw) return null;
  return isNoExamStudent(gradeRaw) ? 'Kişisel Çalışma' : gradeRaw;
}
