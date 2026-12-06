import AsyncStorage from '@react-native-async-storage/async-storage';

import { getActiveLocale, getDict } from '@/i18n';
import { OnboardingPalette, Palette } from '@/theme/tokens';

/**
 * Çalışma Planım — öğrencinin "hangi gün ne çalışacağım" takvimi.
 * Plan kalemleri cihazda, öğrenci bazında tutulur. Her kalem bir oturum
 * tekniğiyle (oturum süresi × oturum sayısı, aralarda mola) pomodoro olarak
 * başlatılır.
 */

export type PlanKind = 'pomodoro' | 'konu' | 'soru' | 'deneme' | 'tekrar' | 'diger';

/** Yeni plan kurarken seçilen kategoriler; tekrar ve diğer yalnızca eski kayıtlarda kalır. */
export const PLAN_CATEGORIES: PlanKind[] = ['pomodoro', 'konu', 'soru', 'deneme'];

export const PLAN_KIND_LABEL: Record<PlanKind, string> = {
  pomodoro: 'Pomodoro Kişisel Çalışma',
  konu: 'Konu Çalışması',
  soru: 'Soru Çözümü',
  deneme: 'Deneme',
  tekrar: 'Tekrar',
  diger: 'Diğer',
};

/** Tam sınav denemesi: süresi sınavın kendi süresidir, oturum tekniği seçilmez. */
export type PlanExam = 'tyt' | 'ayt' | 'lgs';

export type PlanExamInfo = {
  label: string;
  /** Seçim düğmesindeki kısa ad. */
  short: string;
  /** Sınavın oturumları, sırayla (LGS iki oturumlu). */
  sessions: { title: string; minutes: number }[];
  /** Oturumlar arası mola (dk); tek oturumluda kullanılmaz. */
  breakMinutes: number;
  detail: string;
};

/** Süreler Denemelerim ekranındaki resmî sürelerle aynı. */
export const PLAN_EXAMS: Record<PlanExam, PlanExamInfo> = {
  tyt: {
    label: 'TYT Denemesi',
    short: 'TYT',
    sessions: [{ title: 'TYT', minutes: 165 }],
    breakMinutes: 0,
    detail: '120 soru · 165 dk',
  },
  ayt: {
    label: 'AYT Denemesi',
    short: 'AYT',
    sessions: [{ title: 'AYT', minutes: 180 }],
    breakMinutes: 0,
    detail: '80 soru · 180 dk',
  },
  lgs: {
    label: 'LGS Denemesi',
    short: 'LGS',
    sessions: [
      { title: 'Sözel Bölüm', minutes: 75 },
      { title: 'Sayısal Bölüm', minutes: 80 },
    ],
    breakMinutes: 15,
    detail: 'Sözel 75 dk + Sayısal 80 dk',
  },
};

export type StudyPlanItem = {
  id: string;
  /** Yerel tarih: 'YYYY-MM-DD' */
  date: string;
  kind: PlanKind;
  /** "TYT Matematik", "Fizik" … seçilmediyse null. */
  subject: string | null;
  topic: string | null;
  /** Soru çözümünde konu yerine karma (tüm konulardan) çözüm. */
  mixed?: boolean;
  /** Tam sınav denemesi (TYT / AYT / LGS). */
  exam?: PlanExam | null;
  /** Pomodoro kişisel çalışmada kısa açıklama; eski kayıtlarda hedef/not. */
  note: string | null;
  /** 'HH:MM' — eski kayıtlarda; yeni planda saat sorulmuyor. */
  time: string | null;
  /** Bir oturumun süresi (dk). Eski kayıtlarda tek oturumun süresi. */
  durationMinutes: number | null;
  /** Oturum sayısı; yoksa 1. */
  sessions?: number;
  /** Oturumlar arası mola (dk). */
  breakMinutes?: number;
  /** Takvimde ve listede planın rengi (PLAN_COLORS sırası). */
  colorIndex?: number;
  /** Öğrencinin bu planı ilk başlattığı an. */
  startedAt?: string | null;
  /** Bu plandan kaydedilen odak süresi (dk). */
  focusMinutes?: number;
  done: boolean;
  doneAt: string | null;
  createdAt: string;
};

export type PlanDraft = Pick<
  StudyPlanItem,
  | 'date'
  | 'kind'
  | 'subject'
  | 'topic'
  | 'mixed'
  | 'exam'
  | 'note'
  | 'time'
  | 'durationMinutes'
  | 'sessions'
  | 'breakMinutes'
>;

// -----------------------------------------------------------------------------
// Renkler — her plan kendi renginde (marka paletinden)
// -----------------------------------------------------------------------------

export const PLAN_COLORS: readonly string[] = [
  Palette.orange,
  Palette.blue,
  Palette.pink,
  Palette.green,
  Palette.purple,
  OnboardingPalette.accent,
];

function hashString(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function planColor(item: Pick<StudyPlanItem, 'id' | 'colorIndex'>): string {
  const index = typeof item.colorIndex === 'number' ? item.colorIndex : hashString(item.id);
  return PLAN_COLORS[((index % PLAN_COLORS.length) + PLAN_COLORS.length) % PLAN_COLORS.length];
}

/** Aynı günün planları farklı renkte olsun: o gün en az kullanılan renk. */
export function nextColorIndex(items: StudyPlanItem[], date: string, excludeId?: string): number {
  const counts = PLAN_COLORS.map(() => 0);
  for (const item of items) {
    if (item.date !== date || item.id === excludeId) continue;
    const color = planColor(item);
    const index = PLAN_COLORS.indexOf(color);
    if (index >= 0) counts[index] += 1;
  }
  let best = 0;
  for (let i = 1; i < counts.length; i++) if (counts[i] < counts[best]) best = i;
  return best;
}

// -----------------------------------------------------------------------------
// Tarih yardımcıları (hepsi yerel saat)
// -----------------------------------------------------------------------------

export const MONTH_NAMES = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
];

const WEEKDAY_NAMES = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map((p) => parseInt(p, 10));
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDaysToKey(key: string, days: number): string {
  const date = fromDateKey(key);
  date.setDate(date.getDate() + days);
  return toDateKey(date);
}

/** "3 Aralık Perşembe" (localized) */
export function formatPlanDate(key: string): string {
  const date = fromDateKey(key);
  const dict = getDict(getActiveLocale());
  const monthName = dict.plan.months[date.getMonth()] ?? MONTH_NAMES[date.getMonth()];
  const weekdayName = dict.plan.weekdays[date.getDay()] ?? WEEKDAY_NAMES[date.getDay()];
  return `${date.getDate()} ${monthName} ${weekdayName}`;
}

/** Haftanın Pazartesi gününün anahtarı. */
export function weekStartKey(key: string): string {
  const date = fromDateKey(key);
  const offset = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - offset);
  return toDateKey(date);
}

/** Profildeki "Günlük kaç saat çalışabilirsin?" cevabı (dakika): "1,5 saat" → 90. */
export function dailyStudyMinutes(dailyHours?: string | null): number {
  if (!dailyHours) return 60;
  const lower = dailyHours.toLowerCase().trim();
  if (lower.includes('dakika') || lower.includes('dk')) {
    const num = parseInt(lower.replace(/[^\d]/g, ''), 10);
    return isNaN(num) || num <= 0 ? 30 : num;
  }
  if (lower.includes('saat')) {
    const val = parseFloat(lower.replace('saat', '').replace(',', '.').trim());
    if (!isNaN(val) && val > 0) return Math.round(val * 60);
  }
  const fallbackNum = parseInt(lower.replace(/[^\d]/g, ''), 10);
  return !isNaN(fallbackNum) && fallbackNum > 0 ? fallbackNum * 60 : 60;
}

// -----------------------------------------------------------------------------
// Kalem yardımcıları
// -----------------------------------------------------------------------------

/** Planın oturumları (dk), sırayla. Tam denemede sınavın oturumları. */
export function planItemSessionMinutes(item: Pick<StudyPlanItem, 'exam' | 'durationMinutes' | 'sessions'>): number[] {
  if (item.exam && PLAN_EXAMS[item.exam]) return PLAN_EXAMS[item.exam].sessions.map((s) => s.minutes);
  const count = Math.max(1, Math.min(6, Math.round(item.sessions ?? 1)));
  const minutes = Math.max(1, Math.round(item.durationMinutes ?? 25));
  return Array.from({ length: count }, () => minutes);
}

export function planItemBreakMinutes(item: Pick<StudyPlanItem, 'exam' | 'breakMinutes'>): number {
  if (item.exam && PLAN_EXAMS[item.exam]) return PLAN_EXAMS[item.exam].breakMinutes;
  return Math.max(1, Math.round(item.breakMinutes ?? 10));
}

/** Planın toplam odak süresi (molalar hariç, dk). */
export function planItemFocusMinutes(item: Pick<StudyPlanItem, 'exam' | 'durationMinutes' | 'sessions'>): number {
  return planItemSessionMinutes(item).reduce((sum, m) => sum + m, 0);
}

/** "3 × 40 dk · 10 dk mola", "75 + 80 dk · 15 dk mola", "165 dk". */
export function describePlanItemSessions(
  item: Pick<StudyPlanItem, 'exam' | 'durationMinutes' | 'sessions' | 'breakMinutes'>
): string {
  const dict = getDict(getActiveLocale());
  const minShort = dict.common.minShort;
  const minutes = planItemSessionMinutes(item);
  if (minutes.length === 1) return `${minutes[0]} ${minShort}`;
  const same = minutes.every((m) => m === minutes[0]);
  const work = same ? `${minutes.length} × ${minutes[0]} ${minShort}` : `${minutes.join(' + ')} ${minShort}`;
  return `${work} · ${planItemBreakMinutes(item)} ${minShort} ${dict.plan.breakLabel}`;
}

/** "2 sa 30 dk", "45 dk". */
export function formatMinutes(total: number): string {
  const { minShort, hourShort } = getDict(getActiveLocale()).common;
  const hours = Math.floor(total / 60);
  const minutes = Math.round(total % 60);
  if (hours && minutes) return `${hours} ${hourShort} ${minutes} ${minShort}`;
  if (hours) return `${hours} ${hourShort}`;
  return `${minutes} ${minShort}`;
}

function localizedKindLabel(kind: PlanKind): string {
  const dict = getDict(getActiveLocale());
  if (kind === 'pomodoro' || kind === 'konu' || kind === 'soru' || kind === 'deneme') {
    return dict.plan.kinds[kind];
  }
  return PLAN_KIND_LABEL[kind] ?? dict.plan.kinds.pomodoro;
}

export function planItemTitle(
  item: Pick<StudyPlanItem, 'kind' | 'subject' | 'topic' | 'note'> & Partial<Pick<StudyPlanItem, 'mixed' | 'exam'>>
): string {
  switch (item.kind) {
    case 'pomodoro':
      return item.note?.trim() || localizedKindLabel('pomodoro');
    case 'soru':
      if (item.mixed) return item.subject ? `${item.subject} · ${localizedKindLabel('soru')}` : localizedKindLabel('soru');
      return item.topic || item.subject || localizedKindLabel('soru');
    case 'deneme':
      if (item.exam && PLAN_EXAMS[item.exam]) return PLAN_EXAMS[item.exam].label;
      return item.subject ? `${item.subject} · ${localizedKindLabel('deneme')}` : localizedKindLabel('deneme');
    default:
      return item.topic || item.subject || localizedKindLabel(item.kind);
  }
}

/** Başlığın altındaki satır: "Konu Çalışması · TYT Matematik". */
export function planItemMeta(
  item: Pick<StudyPlanItem, 'kind' | 'subject' | 'topic'> & Partial<Pick<StudyPlanItem, 'mixed' | 'exam'>>
): string {
  const label = localizedKindLabel(item.kind);
  const showSubject = item.subject && item.topic && !item.mixed && item.kind !== 'deneme';
  return showSubject ? `${label} · ${item.subject}` : label;
}

/** Saatli olanlar saat sırasıyla önde, saatsizler eklenme sırasıyla sonda. */
export function sortPlanItems(items: StudyPlanItem[]): StudyPlanItem[] {
  return [...items].sort((a, b) => {
    if (a.time && b.time) return a.time.localeCompare(b.time) || a.createdAt.localeCompare(b.createdAt);
    if (a.time) return -1;
    if (b.time) return 1;
    return a.createdAt.localeCompare(b.createdAt);
  });
}

function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createPlanItem(draft: PlanDraft, colorIndex: number): StudyPlanItem {
  return {
    ...draft,
    id: newId(),
    colorIndex,
    startedAt: null,
    focusMinutes: 0,
    done: false,
    doneAt: null,
    createdAt: new Date().toISOString(),
  };
}

export function summarizeDay(items: StudyPlanItem[], dateKey: string): { total: number; done: number } {
  let total = 0;
  let done = 0;
  for (const item of items) {
    if (item.date !== dateKey) continue;
    total += 1;
    if (item.done) done += 1;
  }
  return { total, done };
}

/**
 * Odak ekranının parametreleri: oturum tekniği, plan kimliği ve başlık.
 * Oturumlar farklı uzunluktaysa (LGS) `durations`, adı varsa `labels` gider.
 */
export function planItemFocusParams(item: StudyPlanItem): Record<string, string> {
  const minutes = planItemSessionMinutes(item);
  const params: Record<string, string> = {
    planItemId: item.id,
    title: planItemTitle(item),
    seconds: String(minutes[0] * 60),
    sessions: String(minutes.length),
    breakSec: String(planItemBreakMinutes(item) * 60),
  };
  if (minutes.some((m) => m !== minutes[0])) params.durations = minutes.map((m) => m * 60).join(',');
  if (item.exam && PLAN_EXAMS[item.exam]) {
    params.labels = PLAN_EXAMS[item.exam].sessions.map((s) => s.title).join('|');
  }
  return params;
}

// -----------------------------------------------------------------------------
// Kayıt
// -----------------------------------------------------------------------------

const STUDY_PLAN_KEY = 'kocumbenim.studyPlan.v1';

function storageSlot(studentId?: number | null): string {
  return studentId ? String(studentId) : 'default';
}

function isPlanItem(value: unknown): value is StudyPlanItem {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<StudyPlanItem>;
  return typeof v.id === 'string' && typeof v.date === 'string' && typeof v.kind === 'string';
}

export async function loadStudyPlan(studentId?: number | null): Promise<StudyPlanItem[]> {
  try {
    const raw = await AsyncStorage.getItem(STUDY_PLAN_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw)?.[storageSlot(studentId)];
    return Array.isArray(list) ? list.filter(isPlanItem) : [];
  } catch {
    return [];
  }
}

export async function saveStudyPlan(items: StudyPlanItem[], studentId?: number | null): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(STUDY_PLAN_KEY);
    const all = raw ? JSON.parse(raw) : {};
    all[storageSlot(studentId)] = items;
    await AsyncStorage.setItem(STUDY_PLAN_KEY, JSON.stringify(all));
  } catch {
    // Depolama hatası ekranı bozmasın; bir sonraki değişiklikte tekrar denenir.
  }
}

/**
 * Tek bir kalemi günceller (odak ekranı: başladı, odak süresi, bitti).
 * Güncel listeyi döner; kalem yoksa null.
 */
export async function updateStudyPlanItem(
  studentId: number | null | undefined,
  id: string,
  patch: (item: StudyPlanItem) => Partial<StudyPlanItem>
): Promise<StudyPlanItem[] | null> {
  const items = await loadStudyPlan(studentId);
  let found = false;
  const next = items.map((item) => {
    if (item.id !== id) return item;
    found = true;
    return { ...item, ...patch(item) };
  });
  if (!found) return null;
  await saveStudyPlan(next, studentId);
  return next;
}
