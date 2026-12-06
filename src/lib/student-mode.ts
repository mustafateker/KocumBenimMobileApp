import { getActiveLocale, getDict } from '@/i18n';

import { foldTurkish } from './maarif-curriculum';

/**
 * "Bir Sınava Hazırlanmıyorum" seçen (veya yurt dışından giren) kullanıcının
 * sınıf değeri; sunucuya da bu metin gider. Bu kullanıcı sınava ya da okul
 * derslerine değil, kendi odak ve alışkanlık hedeflerine Pomodoro + Çalışma
 * Planım ile çalışır.
 */
export const NO_EXAM_GRADE = 'Sınava Hazırlanmıyorum';

export function isNoExamStudent(gradeRaw?: string | number | null): boolean {
  if (gradeRaw == null) return true;
  if (typeof gradeRaw !== 'string') return false;
  const trimmed = gradeRaw.trim();
  if (!trimmed) return true;
  const f = foldTurkish(trimmed);
  return f.includes('hazirlanmiyor') || f.includes('no exam') || f.includes('personal');
}

/**
 * Cihazın saat dilimi ve bölge koduna göre kullanıcının Türkiye'de olup
 * olmadığını (GPS/ek paket gerektirmeden) tahmin eder.
 */
export function isLikelyInTurkey(): boolean {
  try {
    const opts = Intl.DateTimeFormat().resolvedOptions();
    const tz = (opts.timeZone || '').toLowerCase();
    if (tz === 'europe/istanbul' || tz === 'asia/istanbul' || tz === 'turkey') {
      return true;
    }
    const locale = (opts.locale || '').toLowerCase();
    if (locale === 'tr' || locale.endsWith('-tr') || locale.endsWith('_tr')) {
      return true;
    }
    return false;
  } catch {
    return true;
  }
}

export const FOCUS_PURPOSE_OPTIONS = [
  'Kitap Okuma Alışkanlığı',
  'Çalışma Alışkanlığı',
  'Bir Konuda Uzmanlaşmak',
  'Yabancı Dil Öğrenmek',
  'İş & Proje Odaklanması',
  'Üniversite / Akademik Çalışma',
  'Telefon & Ertelemeyi Yenmek',
  'Yaratıcı Üretim & Yazma',
  'Diğer (Kendim Yazayım)',
] as const;

export type FocusPurposeOption = (typeof FOCUS_PURPOSE_OPTIONS)[number];

export type CoachTone = 'supportive' | 'disciplined' | 'concise';
export type PeakWindow = 'morning' | 'afternoon' | 'evening' | 'night';
export type MainDistraction = 'phone' | 'starting' | 'boredom' | 'fatigue';

export const COACH_TONE_OPTIONS: {
  value: CoachTone;
  label: string;
  description: string;
}[] = [
  {
    value: 'supportive',
    label: 'Sakin ve Destekleyici',
    description: 'Baskı yapmadan, adım adım yanımda ol',
  },
  {
    value: 'disciplined',
    label: 'Net ve Disiplinli',
    description: 'Bahane dinleme, beni hedefe kilitle',
  },
  {
    value: 'concise',
    label: 'Kısa ve Direkt',
    description: 'Uzatmadan sadece sıradaki adımı söyle',
  },
];

export function coachToneLabel(tone?: string | null): string {
  const dict = getDict(getActiveLocale());
  if (tone === 'disciplined') return dict.onboarding.toneDisciplinedTitle;
  if (tone === 'concise') return dict.onboarding.toneConciseTitle;
  return dict.onboarding.toneSupportiveTitle;
}

/** Amacı ve isteğe bağlı alt alanı tek bir okunabilir hedef metnine birleştirir. */
export function formatFocusGoal(purpose: string, customArea?: string | null): string {
  const cleanPurpose = purpose.trim();
  const cleanArea = (customArea ?? '').trim();
  if (!cleanPurpose || cleanPurpose === 'Diğer (Kendim Yazayım)') {
    return cleanArea || 'Kişisel Odak';
  }
  if (!cleanArea) return cleanPurpose;
  return `${cleanPurpose}: ${cleanArea}`;
}

/** Kayıtlı hedef metnini (varsa) ana amaç + özel alan olarak ayırır. */
export function parseFocusGoal(goal?: string | null): { purpose: string; customArea: string } {
  const raw = (goal ?? '').trim();
  if (!raw) return { purpose: '', customArea: '' };
  const sep = raw.indexOf(':');
  if (sep > 0) {
    const left = raw.slice(0, sep).trim();
    const right = raw.slice(sep + 1).trim();
    return { purpose: left, customArea: right };
  }
  if ((FOCUS_PURPOSE_OPTIONS as readonly string[]).includes(raw)) {
    return { purpose: raw, customArea: '' };
  }
  return { purpose: 'Diğer (Kendim Yazayım)', customArea: raw };
}

/** Profil rozetinde ve koç ekranında sınıf yerine gösterilen ad. */
export function gradeDisplayLabel(gradeRaw?: string | null, goal?: string | null): string | null {
  if (!gradeRaw && !goal) return null;
  if (isNoExamStudent(gradeRaw)) {
    const { purpose, customArea } = parseFocusGoal(goal);
    const dict = getDict(getActiveLocale());
    if (purpose === 'Diğer (Kendim Yazayım)' && customArea) return customArea;
    const trIdx = (FOCUS_PURPOSE_OPTIONS as readonly string[]).indexOf(purpose);
    if (trIdx >= 0 && trIdx < dict.onboarding.purposes.length) {
      return customArea ? `${dict.onboarding.purposes[trIdx]}: ${customArea}` : dict.onboarding.purposes[trIdx];
    }
    return purpose || dict.profile.personalFocus;
  }
  return gradeRaw ?? null;
}
