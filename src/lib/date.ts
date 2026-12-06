import { getActiveLocale, getDict } from '@/i18n';

/** Tarih anahtarlari her yerde yerel saate gore 'YYYY-MM-DD'. */

function dayKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayKey(): string {
  return dayKey();
}

export function dayLabel(key: string): string {
  const d = new Date(key + 'T00:00:00');
  const dict = getDict(getActiveLocale());
  // weekdaysShort Pazartesi'den baslar [Mon..Sun]; JS getDay() 0=Pazar
  const idx = (d.getDay() + 6) % 7;
  return dict.plan.weekdaysShort[idx] ?? '';
}

/** 3725 -> "1 sa 2 dk" · 180 -> "3 dk" (localized) */
export function humanDuration(seconds: number): string {
  const { minShort, hourShort } = getDict(getActiveLocale()).common;
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  if (h > 0) return m > 0 ? `${h}${hourShort} ${m}${minShort}` : `${h}${hourShort}`;
  if (m > 0) return `${m} ${minShort}`;
  return `0 ${minShort}`;
}

/** Zamanlayici icin 05:00 bicimi. */
export function clockFormat(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const m = String(Math.floor(total / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return `${m}:${s}`;
}

/** "YYYY-MM-DD" ya da tam ISO string'i "5 Eylül" bicimine cevirir. */
export function formatShortDate(dateKeyOrIso: string): string {
  const d = dateKeyOrIso.includes('T') ? new Date(dateKeyOrIso) : new Date(dateKeyOrIso + 'T00:00:00');
  const dict = getDict(getActiveLocale());
  return `${d.getDate()} ${dict.plan.months[d.getMonth()]}`;
}

/** Ozel ders gibi gelecek bir zaman icin: "5 Eylul Cuma · 16:00". */
export function formatLessonDateTime(iso: string): string {
  const d = new Date(iso);
  const dict = getDict(getActiveLocale());
  const datePart = `${d.getDate()} ${dict.plan.months[d.getMonth()]} ${dict.plan.weekdays[d.getDay()]}`;
  const timePart = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return `${datePart} · ${timePart}`;
}

/** "2 saat once" gibi kisa bagil zaman. */
export function relativeTime(iso: string): string {
  const locale = getActiveLocale();
  const dict = getDict(locale);
  const diffMs = Date.now() - Date.parse(iso);
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return dict.profile.justNow;
  if (mins < 60) return `${mins} ${dict.common.minShort} ${dict.profile.agoSuffix}`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} ${dict.common.hourShort} ${dict.profile.agoSuffix}`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} ${dict.common.days} ${dict.profile.agoSuffix}`;
  return formatShortDate(iso);
}
