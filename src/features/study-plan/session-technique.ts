import { MAX_PLAN_SESSIONS } from '@/features/focus/plan';
import { formatMinutes, type PlanKind } from '@/lib/study-plan';

/**
 * Oturum tekniği: öğrenci o gün ne kadar çalışacağını seçer, Koçum bunu
 * oturum süresi → oturum sayısı → mola süresi olarak böler. Öğrenci sonra
 * üçünü de kendisi değiştirebilir.
 */

export type SessionTechnique = {
  sessionMinutes: number;
  sessions: number;
  breakMinutes: number;
};

/** "Bugün ne kadar çalışacaksın?" seçenekleri (dk). */
export const TOTAL_MINUTE_OPTIONS = [30, 60, 90, 120, 180, 240] as const;
export const SESSION_MINUTE_OPTIONS = [25, 30, 40, 45, 50, 60, 90] as const;
export const PLAN_BREAK_OPTIONS = [5, 10, 15, 20] as const;

/**
 * Kategoriye uygun oturum uzunlukları, tercih sırasıyla: kişisel çalışmada
 * klasik 25 dk pomodoro, konu çalışmasında 40-50 dk derin odak, soru
 * çözümünde süreli 30-40 dk bloklar.
 */
const PREFERRED_MINUTES: Record<PlanKind, number[]> = {
  pomodoro: [25, 50],
  konu: [45, 40, 50, 60],
  soru: [30, 40, 45],
  deneme: [40, 45, 60],
  tekrar: [30, 45],
  diger: [25, 50],
};

/** Oturum uzadıkça mola da uzar: 25-30 dk → 5, 40-50 dk → 10, daha uzun → 15 dk. */
export function breakForSession(sessionMinutes: number): number {
  if (sessionMinutes <= 30) return 5;
  if (sessionMinutes <= 50) return 10;
  return 15;
}

export function suggestSessionTechnique(totalMinutes: number, kind: PlanKind): SessionTechnique {
  const total = Math.max(10, Math.round(totalMinutes));
  const prefs = PREFERRED_MINUTES[kind] ?? PREFERRED_MINUTES.pomodoro;

  // Kısa çalışma tek oturum: 30 dk konu çalışması 45 dk'lık oturuma şişirilmez.
  if (total < Math.min(...prefs) + 5) {
    const minutes = Math.max(10, Math.round(total / 5) * 5);
    return { sessionMinutes: minutes, sessions: 1, breakMinutes: breakForSession(minutes) };
  }

  let best = { minutes: prefs[0], sessions: 1, diff: Infinity, rank: Infinity };
  prefs.forEach((minutes, rank) => {
    for (let sessions = 1; sessions <= MAX_PLAN_SESSIONS; sessions++) {
      const diff = Math.abs(minutes * sessions - total);
      if (diff < best.diff || (diff === best.diff && rank < best.rank)) {
        best = { minutes, sessions, diff, rank };
      }
    }
  });
  return { sessionMinutes: best.minutes, sessions: best.sessions, breakMinutes: breakForSession(best.minutes) };
}

/** Öneri satırı: "2 sa için 3 × 40 dk oturum, aralarda 10 dk mola". */
export function describeSuggestion(totalMinutes: number, technique: SessionTechnique): string {
  const head = `${formatMinutes(totalMinutes)} için`;
  if (technique.sessions <= 1) return `${head} tek oturum, ${technique.sessionMinutes} dk`;
  return `${head} ${technique.sessions} × ${technique.sessionMinutes} dk oturum, aralarda ${technique.breakMinutes} dk mola`;
}

/** Açılışta seçili gelen toplam süre: günlük hedeften o güne zaten planlananı düş. */
export function defaultTotalMinutes(dailyMinutes: number, plannedMinutes: number): number {
  const remaining = Math.max(30, dailyMinutes - plannedMinutes);
  let best: number = TOTAL_MINUTE_OPTIONS[0];
  for (const option of TOTAL_MINUTE_OPTIONS) {
    if (Math.abs(option - remaining) < Math.abs(best - remaining)) best = option;
  }
  return best;
}
