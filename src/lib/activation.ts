/**
 * Aktivasyon: kurulumdan sonraki ilk adım, günün tek adımı (seri) ve soruların
 * tahmini cevap süresi. Seri kuralı sunucuyla aynı (API_SPEC §5): bugün 15 dk odak,
 * 1 soru ya da bugünkü ödevlerin hepsi günü seriye saydırır.
 */
import { parseGradeNumber } from './maarif-curriculum';
import { isNoExamStudent } from './student-mode';
import type { QuestionEta, Student } from './types';
import { isMezunStudent } from './yks-curriculum';

/* -------------------------------------------------------------------------- */
/* Türkiye günü                                                               */
/* -------------------------------------------------------------------------- */

/** Türkiye 2016'dan beri yaz-kış UTC+3; sunucunun gün sınırlarıyla aynı. */
const TR_OFFSET_MS = 3 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Sunucunun `lastStreakDate` ile kıyaslanabilen 'YYYY-MM-DD' (Türkiye saati). */
export function trDayKey(date: Date = new Date()): string {
  return new Date(date.getTime() + TR_OFFSET_MS).toISOString().slice(0, 10);
}

export function shiftDayKey(key: string, deltaDays: number): string {
  return new Date(Date.parse(`${key}T00:00:00Z`) + deltaDays * DAY_MS).toISOString().slice(0, 10);
}

/** 0 = pazar … 6 = cumartesi */
function weekdayOf(key: string): number {
  return new Date(`${key}T00:00:00Z`).getUTCDay();
}

/** Türkiye saatine göre gece yarısına kalan dakika. */
function minutesUntilTrMidnight(date: Date): number {
  const tr = new Date(date.getTime() + TR_OFFSET_MS);
  return 24 * 60 - (tr.getUTCHours() * 60 + tr.getUTCMinutes());
}

function trHour(date: Date): number {
  return new Date(date.getTime() + TR_OFFSET_MS).getUTCHours();
}

/* -------------------------------------------------------------------------- */
/* İlk adım                                                                    */
/* -------------------------------------------------------------------------- */

export type FirstStepPlan = {
  /** Kartın başlığı: "TYT Matematik", "Matematik". */
  subject: string;
  /** Sağ üstteki etiket: "8. sınıf · LGS". */
  badge: string;
  /** "12. sınıf için ilk adımın hazır." */
  intro: string;
  /** Önerilen ilk odak süresi (dk). */
  minutes: 15 | 25;
};

/** Kurulumda seçilen sınıfa göre ilk odak önerisi: 8. sınıf ve altı 15 dk, lise ve mezun 25 dk. */
export function firstStepPlan(grade?: string | null): FirstStepPlan {
  if (isNoExamStudent(grade)) {
    return { subject: 'Kişisel çalışma', badge: 'Kişisel çalışma', intro: 'Kişisel çalışman için ilk adımın hazır.', minutes: 25 };
  }
  if (isMezunStudent(grade)) {
    return { subject: 'TYT Matematik', badge: 'Mezun · YKS', intro: 'YKS hazırlığın için ilk adımın hazır.', minutes: 25 };
  }
  const g = parseGradeNumber(grade);
  const gradeText = `${g}. sınıf`;
  if (g === 12) {
    return { subject: 'TYT Matematik', badge: `${gradeText} · YKS`, intro: `${gradeText} için ilk adımın hazır.`, minutes: 25 };
  }
  if (g >= 9) {
    return { subject: 'Matematik', badge: gradeText, intro: `${gradeText} için ilk adımın hazır.`, minutes: 25 };
  }
  if (g === 8) {
    return { subject: 'Matematik', badge: `${gradeText} · LGS`, intro: `${gradeText} için ilk adımın hazır.`, minutes: 15 };
  }
  return { subject: 'Matematik', badge: gradeText, intro: `${gradeText} için ilk adımın hazır.`, minutes: 15 };
}

/** Sunucunun odak XP kuralı: 25 dk = 15 XP, orantılı, en az 1. */
export function focusXpFor(minutes: number): number {
  return Math.max(1, Math.round((minutes * 15) / 25));
}

/** İlk değer anı görüldü mü? Alanı henüz dönmeyen eski sunucuda kartlar gösterilmez. */
export function isActivated(student: Pick<Student, 'firstValueAt'>): boolean {
  return student.firstValueAt !== null;
}

/* -------------------------------------------------------------------------- */
/* Günün tek adımı                                                             */
/* -------------------------------------------------------------------------- */

export const DAILY_STEP_MINUTES = 15;
/** Bu saatten sonra adım atılmadıysa seri "tehlikede" görünür. */
const AT_RISK_FROM_HOUR = 19;

export type WeekDay = { key: string; label: string; isToday: boolean; done: boolean; future: boolean };

export type DailyStep = {
  done: boolean;
  /** Adımı neyin tamamladığı (kartın alt satırı için). */
  via: 'focus' | 'question' | 'tasks' | null;
  minutes: number;
  remainingMinutes: number;
  /** Akşam oldu, seri var ama bugün adım yok. */
  atRisk: boolean;
  /** "3 sa" / "40 dk" */
  timeLeft: string;
  streak: number;
  week: WeekDay[];
};

const WEEK_LABELS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

export function computeDailyStep(student: Student, todayMinutes: number, now: Date = new Date()): DailyStep {
  const today = trDayKey(now);
  const dailyXp = student.gamification?.dailyXp;
  const questionToday = Boolean(dailyXp && dailyXp.date === today && dailyXp.questions > 0);
  const minutes = Math.max(0, Math.floor(todayMinutes));
  const focusDone = minutes >= DAILY_STEP_MINUTES;
  const done = student.lastStreakDate === today || focusDone || questionToday;
  const via: DailyStep['via'] = !done ? null : focusDone ? 'focus' : questionToday ? 'question' : 'tasks';

  // Seri zinciri: son sayılan günden geriye `streak` gün. Zincir dün ya da bugün bitmiyorsa kopmuştur.
  const streakDays = new Set<string>();
  const last = student.lastStreakDate ?? null;
  const yesterday = shiftDayKey(today, -1);
  if (last && student.streak > 0 && (last === today || last === yesterday)) {
    for (let i = 0; i < Math.min(student.streak, 7); i += 1) {
      streakDays.add(shiftDayKey(last, -i));
    }
  }
  if (done) streakDays.add(today);
  // Sunucu henüz bugünü saymadıysa (kullanıcı tazelenmedi) seri bir gün eksik görünmesin.
  let streak = student.streak;
  if (done && last !== today) {
    streak = last === yesterday && student.streak > 0 ? student.streak + 1 : 1;
  }

  const monday = shiftDayKey(today, -((weekdayOf(today) + 6) % 7));
  const week: WeekDay[] = WEEK_LABELS.map((label, i) => {
    const key = shiftDayKey(monday, i);
    const isToday = key === today;
    return { key, label: isToday ? 'Bugün' : label, isToday, done: streakDays.has(key), future: key > today };
  });

  const minsLeft = minutesUntilTrMidnight(now);
  const timeLeft = minsLeft >= 60 ? `${Math.floor(minsLeft / 60)} sa` : `${Math.max(1, minsLeft)} dk`;

  return {
    done,
    via,
    minutes,
    remainingMinutes: Math.max(0, DAILY_STEP_MINUTES - minutes),
    atRisk: !done && student.streak > 0 && trHour(now) >= AT_RISK_FROM_HOUR,
    timeLeft,
    streak,
    week,
  };
}

/* -------------------------------------------------------------------------- */
/* Tahmini cevap süresi                                                        */
/* -------------------------------------------------------------------------- */

/** Bundan uzun süreler cesaret kırar; gösterilmez. */
const ETA_MAX_MINUTES = 48 * 60;

/** Gösterilebilir medyan (dk); veri yoksa ya da çok uzunsa null. */
export function usableEtaMinutes(eta: QuestionEta | null | undefined): number | null {
  const m = eta?.medianMinutes;
  return typeof m === 'number' && m > 0 && m <= ETA_MAX_MINUTES ? m : null;
}

/** "Zeynep Kaya" -> "Zeynep Hoca"; koç adı yoksa "Koçun". */
export function coachDisplayName(name?: string | null): string {
  const first = (name ?? '').trim().split(/\s+/)[0];
  return first ? `${first} Hoca` : 'Koçun';
}

/** Yuvarlanmış süre: 40 -> "40 dakika", 170 -> "3 saat". */
function roughDuration(minutes: number): { value: number; unit: 'dakika' | 'saat' } {
  if (minutes < 60) return { value: Math.max(5, Math.round(minutes / 5) * 5), unit: 'dakika' };
  return { value: Math.max(1, Math.round(minutes / 60)), unit: 'saat' };
}

/** "~3 saatte", "~40 dakikada" */
export function etaPhrase(minutes: number): string {
  const { value, unit } = roughDuration(minutes);
  return `~${value} ${unit === 'saat' ? 'saatte' : 'dakikada'}`;
}

/** "Zeynep Hoca genelde ~3 saatte cevaplıyor" / "Koçlarımız genelde ~2 saatte cevaplıyor" */
export function etaSentence(eta: QuestionEta, minutes: number): string {
  const who = eta.scope === 'pool' ? 'Koçlarımız' : coachDisplayName(eta.coachName);
  return `${who} genelde ${etaPhrase(minutes)} cevaplıyor`;
}

/** Bekleyen soru için kalan süre: "~2 saat içinde cevap bekleniyor"; süre aşıldıysa null. */
export function pendingEtaText(createdAt: string, minutes: number, now: number = Date.now()): string | null {
  const created = Date.parse(createdAt);
  if (!Number.isFinite(created)) return null;
  const elapsed = Math.max(0, (now - created) / 60000);
  const remaining = minutes - elapsed;
  if (remaining > 0) {
    const { value, unit } = roughDuration(remaining);
    return `~${value} ${unit} içinde cevap bekleniyor`;
  }
  return elapsed < minutes * 2 ? 'Cevap yakında bekleniyor' : null;
}

/** Cevaplanan soru: "1 sa 40 dk'da cevaplandı". */
export function answeredInText(createdAt: string, answeredAt: string | null): string | null {
  if (!answeredAt) return null;
  const minutes = Math.round((Date.parse(answeredAt) - Date.parse(createdAt)) / 60000);
  if (!Number.isFinite(minutes) || minutes <= 0) return null;
  if (minutes < 60) return `${minutes} dakikada cevaplandı`;
  if (minutes < 24 * 60) {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return m === 0 ? `${h} saatte cevaplandı` : `${h} sa ${m} dk'da cevaplandı`;
  }
  return `${Math.round(minutes / (24 * 60))} günde cevaplandı`;
}
