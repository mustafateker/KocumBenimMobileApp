/**
 * Çok oturumlu odak planı: ör. 3 × 60 dk oturum, aralarda 10 dk mola.
 *
 * Ana sayfada kurulur; odak ekranında "oturum → mola → oturum" akışı olarak
 * sırayla işler. Bu dosya yalnızca saf hesap içerir (ekran ve zamanlayıcı yok),
 * böylece test edilebilir.
 */

import { fmt, getActiveLocale, getDict } from '@/i18n';

export type FocusPhaseKind = 'work' | 'break';

export type FocusPhase = {
  kind: FocusPhaseKind;
  /** Adımın süresi (saniye). */
  sec: number;
  /** Oturum numarası (1'den başlar). Mola, kendinden önceki oturumun numarasını taşır. */
  session: number;
  /** Çalışma oturumunun adı (LGS denemesinde "Sözel Bölüm"); yoksa "1. Oturum" yazılır. */
  title?: string;
};

export type FocusPlan = {
  /** Bir oturumun süresi (saniye); oturumlar farklıysa ilkinin süresi. */
  workSec: number;
  /** Oturum sayısı. */
  sessions: number;
  /** Oturumlar arasındaki mola (saniye). */
  breakSec: number;
  /** Oturumlar farklı uzunluktaysa her birinin süresi (saniye), sırayla. */
  sessionSecs?: number[];
  /** Oturumların adı, sırayla; yalnızca her oturuma ad verildiyse. */
  sessionTitles?: string[];
};

export type FocusPhaseStatus = 'done' | 'active' | 'pending';

export const MIN_PLAN_SESSIONS = 1;
export const MAX_PLAN_SESSIONS = 6;
/** Ana sayfada sunulan mola seçenekleri (dakika). */
export const BREAK_MINUTE_OPTIONS = [5, 10, 15, 20] as const;
export const DEFAULT_BREAK_MINUTES = 10;

const DEFAULT_WORK_SEC = 25 * 60;
const MIN_WORK_SEC = 60;
/** Tek oturum en fazla 12 saat (sunucunun da kabul ettiği üst sınır). */
const MAX_WORK_SEC = 12 * 60 * 60;
const MAX_TITLE_LENGTH = 40;
const MIN_BREAK_SEC = 60;
const MAX_BREAK_SEC = 30 * 60;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/** "4500,4800" → [4500, 4800]. Geçersiz bir değer varsa hiç kullanılmaz. */
function parseDurations(raw: string | undefined): number[] | null {
  if (!raw) return null;
  const parts = raw.split(',');
  if (parts.length < MIN_PLAN_SESSIONS || parts.length > MAX_PLAN_SESSIONS) return null;
  const secs = parts.map((p) => Math.round(Number(p)));
  if (secs.some((sec) => !Number.isFinite(sec) || sec < MIN_WORK_SEC || sec > MAX_WORK_SEC)) return null;
  return secs;
}

/** "Sözel Bölüm|Sayısal Bölüm" — sayısı oturum sayısını tutmazsa kullanılmaz. */
function parseTitles(raw: string | undefined, sessions: number): string[] | undefined {
  if (!raw) return undefined;
  const titles = raw.split('|').map((t) => t.trim().slice(0, MAX_TITLE_LENGTH));
  if (titles.length !== sessions || titles.some((t) => !t)) return undefined;
  return titles;
}

/**
 * Odak ekranının parametrelerini plana çevirir. `sessions` gelmezse tek oturum:
 * Görevlerim'den açılan eski tek oturumlu akış aynen sürer. `durations` her
 * oturumun süresini ayrı verir (LGS denemesi: 75 + 80 dk); o zaman `seconds`
 * ve `sessions` yerine o kullanılır.
 */
export function parseFocusPlan(params: {
  seconds?: string;
  sessions?: string;
  breakSec?: string;
  durations?: string;
  labels?: string;
}): FocusPlan {
  const rawBreak = Math.round(Number(params.breakSec));
  const breakSec =
    Number.isFinite(rawBreak) && rawBreak > 0
      ? clamp(rawBreak, MIN_BREAK_SEC, MAX_BREAK_SEC)
      : DEFAULT_BREAK_MINUTES * 60;

  const durations = parseDurations(params.durations);
  if (durations) {
    const sessionTitles = parseTitles(params.labels, durations.length);
    return {
      workSec: durations[0],
      sessions: durations.length,
      breakSec,
      sessionSecs: durations,
      ...(sessionTitles ? { sessionTitles } : {}),
    };
  }

  // Tek oturumlu ekranla aynı kural: en az 1 dk, gelmezse 25 dk.
  const workSec = clamp(Math.round(Number(params.seconds)) || DEFAULT_WORK_SEC, MIN_WORK_SEC, MAX_WORK_SEC);

  const rawSessions = Math.round(Number(params.sessions));
  const sessions = Number.isFinite(rawSessions)
    ? clamp(rawSessions, MIN_PLAN_SESSIONS, MAX_PLAN_SESSIONS)
    : MIN_PLAN_SESSIONS;

  const sessionTitles = parseTitles(params.labels, sessions);
  return { workSec, sessions, breakSec, ...(sessionTitles ? { sessionTitles } : {}) };
}

/** n. oturumun süresi (saniye); n 1'den başlar. */
export function sessionSec(plan: FocusPlan, session: number): number {
  return plan.sessionSecs?.[session - 1] ?? plan.workSec;
}

/** Oturum 1 → Mola → Oturum 2 → … → Son oturum. Son oturumdan sonra mola yok. */
export function buildFocusPhases(plan: FocusPlan): FocusPhase[] {
  const phases: FocusPhase[] = [];
  for (let session = 1; session <= plan.sessions; session++) {
    const title = plan.sessionTitles?.[session - 1];
    phases.push({ kind: 'work', sec: sessionSec(plan, session), session, ...(title ? { title } : {}) });
    if (session < plan.sessions) phases.push({ kind: 'break', sec: plan.breakSec, session });
  }
  return phases;
}

export function planTotals(plan: FocusPlan): { workSec: number; breakSec: number; totalSec: number } {
  let workSec = 0;
  for (let session = 1; session <= plan.sessions; session++) workSec += sessionSec(plan, session);
  const breakSec = plan.breakSec * Math.max(0, plan.sessions - 1);
  return { workSec, breakSec, totalSec: workSec + breakSec };
}

/** Adım satırları için: "60 dk", "25 dk 30 sn". */
export function formatPhaseDuration(sec: number): string {
  const total = Math.max(0, Math.round(sec));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  const minShort = getDict(getActiveLocale()).common.minShort;
  if (minutes === 0) return `${seconds}s`;
  return seconds ? `${minutes} ${minShort} ${seconds}s` : `${minutes} ${minShort}`;
}

/** Toplam süre için: "3 sa 20 dk", "50 dk". */
export function formatTotalDuration(sec: number): string {
  const total = Math.max(0, Math.round(sec));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const { minShort, hourShort } = getDict(getActiveLocale()).common;
  const parts: string[] = [];
  if (hours) parts.push(`${hours} ${hourShort}`);
  if (minutes) parts.push(`${minutes} ${minShort}`);
  if (seconds && !hours) parts.push(`${seconds}s`);
  return parts.length ? parts.join(' ') : `0 ${minShort}`;
}

export function phaseTitle(phase: FocusPhase): string {
  const dict = getDict(getActiveLocale());
  if (phase.kind === 'break') return dict.plan.breakLabel;
  return phase.title ?? `${phase.session}. ${dict.plan.sessionWord}`;
}

/** Bildirim cümlelerinde: "Sözel Bölüm", "2. oturum". */
function sessionLabel(phase: FocusPhase): string {
  return phase.title ?? `${phase.session}. ${getDict(getActiveLocale()).plan.sessionWord}`;
}

/**
 * Kısa özet: "3 × 60 dk · 2 × 10 dk mola · 3 sa 20 dk".
 */
export function describePlan(plan: FocusPlan): string {
  const dict = getDict(getActiveLocale());
  if (plan.sessions <= 1) return `1 × ${formatPhaseDuration(plan.workSec)}`;
  const totals = planTotals(plan);
  const breaks = plan.sessions - 1;
  const secs = Array.from({ length: plan.sessions }, (_, i) => sessionSec(plan, i + 1));
  const work = secs.every((sec) => sec === secs[0])
    ? `${plan.sessions} × ${formatPhaseDuration(secs[0])}`
    : `${plan.sessions} ${dict.plan.sessionWord} (${secs.map(formatPhaseDuration).join(' + ')})`;
  return `${work} · ${breaks} × ${formatPhaseDuration(plan.breakSec)} ${dict.plan.breakLabel} · ${formatTotalDuration(
    totals.totalSec
  )}`;
}

export function phaseStatus(index: number, currentIndex: number, finished: boolean): FocusPhaseStatus {
  if (finished || index < currentIndex) return 'done';
  return index === currentIndex ? 'active' : 'pending';
}

export type TimelineStep = {
  /** Şimdi işleyen adım. */
  index: number;
  /** Şimdi işleyen adımda geçen süre (saniye). */
  elapsedSec: number;
  /** Bu adımda biten adımların sıra numaraları (eskiden yeniye). */
  completed: number[];
  /** Son adım da bitti mi? */
  finished: boolean;
};

/**
 * Geçen süre adımın süresini aştıysa artanı sonraki adımlara taşır. Uygulama
 * arka planda kaldığında (ekran kilitli) aradaki oturum ve molalar da böylece
 * doğru sayılır: 60 dk oturum + 10 dk mola sonra dönen öğrenci 2. oturumun
 * başında olur.
 */
export function advanceTimeline(phases: FocusPhase[], index: number, elapsedSec: number): TimelineStep {
  const completed: number[] = [];
  let current = index;
  let elapsed = Math.max(0, elapsedSec);
  while (current < phases.length && elapsed >= phases[current].sec) {
    elapsed -= phases[current].sec;
    completed.push(current);
    current++;
  }
  if (current >= phases.length) {
    const last = phases.length - 1;
    return { index: last, elapsedSec: phases[last]?.sec ?? 0, completed, finished: true };
  }
  return { index: current, elapsedSec: elapsed, completed, finished: false };
}

export type PhaseAlert = {
  /** Biten adımın sıra numarası. */
  index: number;
  /** Şimdiden kaç saniye sonra. */
  inSec: number;
  title: string;
  body: string;
};

/**
 * Bir adım bittiğinde öğrenciye gidecek bildirim metni (emoji yok).
 * `afterNext`, moladan sonra gelecek oturumdur (adı "Sıradaki: …" için).
 */
export function phaseEndMessage(
  ended: FocusPhase,
  next: FocusPhase | undefined,
  totalSessions: number,
  afterNext?: FocusPhase
): { title: string; body: string } {
  const dict = getDict(getActiveLocale());
  if (!next) {
    return {
      title: dict.duo.outcomePlanDoneTitle,
      body: dict.focusUi.planCompletedBadge,
    };
  }
  if (ended.kind === 'work') {
    const upcoming = afterNext
      ? sessionLabel(afterNext)
      : sessionLabel({ kind: 'work', session: ended.session + 1, sec: 0 });
    return {
      title: `${capitalize(sessionLabel(ended))} · ${dict.focusUi.statusDone}`,
      body: fmt(dict.focusUi.breakTimeHint, { next: upcoming }),
    };
  }
  return {
    title: `${dict.focusUi.breakLabel} · ${dict.focusUi.statusDone}`,
    body: `${capitalize(sessionLabel(next))} · ${dict.focusUi.inFocusNotice}`,
  };
}

function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase() + text.slice(1);
}

/** Şu anki adımın kalanından başlayarak her adım geçişi için bildirim zamanı. */
export function upcomingPhaseAlerts(phases: FocusPhase[], index: number, elapsedSec: number): PhaseAlert[] {
  const totalSessions = phases.filter((p) => p.kind === 'work').length;
  const alerts: PhaseAlert[] = [];
  let at = 0;
  for (let i = index; i < phases.length; i++) {
    at += i === index ? Math.max(0, phases[i].sec - elapsedSec) : phases[i].sec;
    alerts.push({
      index: i,
      inSec: Math.max(1, Math.round(at)),
      ...phaseEndMessage(phases[i], phases[i + 1], totalSessions, phases[i + 2]),
    });
  }
  return alerts;
}
