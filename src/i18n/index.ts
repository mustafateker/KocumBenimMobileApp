import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { NativeModules, Platform } from 'react-native';

import { cs } from './locales/cs';
import { de } from './locales/de';
import { en } from './locales/en';
import { es } from './locales/es';
import { fr } from './locales/fr';
import { it } from './locales/it';
import { ja } from './locales/ja';
import { ko } from './locales/ko';
import { pl } from './locales/pl';
import { pt } from './locales/pt';
import { ru } from './locales/ru';
import { tr } from './locales/tr';
import { SUPPORTED_LOCALES, type AppLocale, type TranslationDict } from './types';

export { SUPPORTED_LOCALES, type AppLocale, type TranslationDict };

export const LOCALE_META: Record<AppLocale, { nativeName: string; code: AppLocale }> = {
  tr: { nativeName: 'Türkçe', code: 'tr' },
  en: { nativeName: 'English', code: 'en' },
  de: { nativeName: 'Deutsch', code: 'de' },
  fr: { nativeName: 'Français', code: 'fr' },
  es: { nativeName: 'Español', code: 'es' },
  it: { nativeName: 'Italiano', code: 'it' },
  pt: { nativeName: 'Português', code: 'pt' },
  ru: { nativeName: 'Русский', code: 'ru' },
  pl: { nativeName: 'Polski', code: 'pl' },
  cs: { nativeName: 'Čeština', code: 'cs' },
  ja: { nativeName: '日本語', code: 'ja' },
  ko: { nativeName: '한국어', code: 'ko' },
};

const DICTIONARIES: Record<AppLocale, TranslationDict> = {
  tr,
  en,
  de,
  fr,
  es,
  it,
  pt,
  ru,
  pl,
  cs,
  ja,
  ko,
};

const STORAGE_KEY = 'kocumbenim.appLocale.v1';

export function normalizeLocale(raw?: string | null): AppLocale {
  if (!raw) return 'en';
  const primary = raw.trim().toLowerCase().replace('_', '-').split('-')[0];
  if ((SUPPORTED_LOCALES as readonly string[]).includes(primary)) {
    return primary as AppLocale;
  }
  return 'en';
}

const REGION_TO_LOCALE: Record<string, AppLocale> = {
  TR: 'tr',
  CY: 'tr',
  DE: 'de',
  AT: 'de',
  LI: 'de',
  FR: 'fr',
  MC: 'fr',
  LU: 'fr',
  ES: 'es',
  MX: 'es',
  AR: 'es',
  CO: 'es',
  CL: 'es',
  PE: 'es',
  VE: 'es',
  EC: 'es',
  UY: 'es',
  PY: 'es',
  BO: 'es',
  CR: 'es',
  PA: 'es',
  DO: 'es',
  GT: 'es',
  HN: 'es',
  SV: 'es',
  NI: 'es',
  IT: 'it',
  SM: 'it',
  VA: 'it',
  PT: 'pt',
  BR: 'pt',
  AO: 'pt',
  MZ: 'pt',
  RU: 'ru',
  BY: 'ru',
  KZ: 'ru',
  PL: 'pl',
  CZ: 'cs',
  JP: 'ja',
  KR: 'ko',
  US: 'en',
  GB: 'en',
  CA: 'en',
  AU: 'en',
  NZ: 'en',
  IE: 'en',
};

function localeFromTimeZone(tzRaw?: string | null): AppLocale | null {
  if (!tzRaw) return null;
  const tz = tzRaw.trim().toLowerCase();
  if (tz === 'europe/istanbul' || tz === 'asia/istanbul' || tz === 'turkey') return 'tr';
  if (tz === 'europe/berlin' || tz === 'europe/vienna' || tz === 'europe/zurich' || tz === 'europe/busingen') return 'de';
  if (tz === 'europe/paris') return 'fr';
  if (
    tz === 'europe/madrid' ||
    tz === 'atlantic/canary' ||
    tz === 'america/mexico_city' ||
    tz.startsWith('america/argentina/') ||
    tz === 'america/bogota' ||
    tz === 'america/santiago' ||
    tz === 'america/lima'
  ) {
    return 'es';
  }
  if (tz === 'europe/rome') return 'it';
  if (
    tz === 'europe/lisbon' ||
    tz === 'america/sao_paulo' ||
    tz === 'america/fortaleza' ||
    tz === 'america/recife' ||
    tz === 'america/bahia'
  ) {
    return 'pt';
  }
  if (
    tz === 'europe/moscow' ||
    tz === 'europe/samara' ||
    tz === 'europe/kaliningrad' ||
    tz === 'asia/yekaterinburg' ||
    tz === 'asia/novosibirsk' ||
    tz === 'asia/vladivostok'
  ) {
    return 'ru';
  }
  if (tz === 'europe/warsaw') return 'pl';
  if (tz === 'europe/prague') return 'cs';
  if (tz === 'asia/tokyo') return 'ja';
  if (tz === 'asia/seoul') return 'ko';
  return null;
}

function readNativeLocaleTag(): string | null {
  try {
    if (Platform.OS === 'ios') {
      const settings = NativeModules.SettingsManager?.settings;
      const candidate =
        (Array.isArray(settings?.AppleLanguages) && settings.AppleLanguages[0]) ||
        settings?.AppleLocale;
      if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
    } else if (Platform.OS === 'android') {
      const candidate = NativeModules.I18nManager?.localeIdentifier;
      if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
    }
  } catch {
    // sessizce devam
  }
  return null;
}

/**
 * İlk açılışta cihaz dili ve ülke/bölge bilgisinden başlangıç dilini seçer:
 * - Cihaz dili desteklenen 11 İngilizce-dışı dilden biriyse doğrudan o dil seçilir.
 * - Aksi halde ülke/bölge veya saat dilimi desteklenen bir ülkeye denk geliyorsa o ülkenin dili seçilir.
 * - Desteklenmeyen bir ülke/dildeyse (Türkiye dışı) varsayılan olarak İngilizce ('en') açılır.
 */
export function detectDeviceLocale(): AppLocale {
  try {
    const intlOpts = Intl.DateTimeFormat().resolvedOptions();
    const nativeTag = readNativeLocaleTag();
    const rawTag = nativeTag || intlOpts.locale || '';
    const parts = rawTag.replace(/_/g, '-').split('-').filter(Boolean);
    const langPart = (parts[0] || '').toLowerCase();
    const regionPart = parts.find((p, i) => i > 0 && p.length === 2)?.toUpperCase();

    // 1. Desteklenen yerel bir dil (İngilizce hariç) açıkça ayarlıysa doğrudan onu kullan.
    if (langPart && langPart !== 'en' && (SUPPORTED_LOCALES as readonly string[]).includes(langPart)) {
      return langPart as AppLocale;
    }

    // 2. Ülke kodundan desteklenen dili bul (örn. en-DE -> de, en-JP -> ja, en-TR -> tr).
    if (regionPart && REGION_TO_LOCALE[regionPart]) {
      return REGION_TO_LOCALE[regionPart];
    }

    // 3. Saat diliminden ülke eşleşmesi (bölge kodu olmayan cihazlar için).
    const tzLocale = localeFromTimeZone(intlOpts.timeZone);
    if (tzLocale) {
      return tzLocale;
    }

    // 4. Türkiye dışındaki desteklenmeyen tüm ülkelerde varsayılan İngilizce.
    return 'en';
  } catch {
    return 'en';
  }
}

let activeLocale: AppLocale = detectDeviceLocale();
const listeners = new Set<(loc: AppLocale) => void>();
let hydrated = false;

export function getActiveLocale(): AppLocale {
  return activeLocale;
}

export function coachBrandName(locale: AppLocale = activeLocale): string {
  return locale === 'tr' ? 'Koçum' : 'Kocum';
}

export function fmt(template: string, params: Record<string, string | number>): string {
  let out = template;
  for (const [key, val] of Object.entries(params)) {
    out = out.split(`{${key}}`).join(String(val));
  }
  return out;
}

export async function hydrateLocale(): Promise<AppLocale> {
  if (hydrated) return activeLocale;
  hydrated = true;
  try {
    const saved = await AsyncStorage.getItem(STORAGE_KEY);
    if (saved) {
      const next = normalizeLocale(saved);
      if (next !== activeLocale) {
        activeLocale = next;
        listeners.forEach((fn) => fn(next));
      }
    }
  } catch {
    // sessizce devam
  }
  return activeLocale;
}

export async function setActiveLocale(next: AppLocale): Promise<void> {
  const normalized = normalizeLocale(next);
  activeLocale = normalized;
  hydrated = true;
  listeners.forEach((fn) => fn(normalized));
  try {
    await AsyncStorage.setItem(STORAGE_KEY, normalized);
  } catch {
    // sessizce devam
  }
}

export function getDict(locale: AppLocale = activeLocale): TranslationDict {
  return DICTIONARIES[locale] ?? en;
}

export function useI18n(): {
  locale: AppLocale;
  dict: TranslationDict;
  setLocale: (next: AppLocale) => Promise<void>;
} {
  const [locale, setLocaleState] = useState<AppLocale>(activeLocale);

  useEffect(() => {
    void hydrateLocale().then((loc) => setLocaleState(loc));
    const listener = (next: AppLocale) => setLocaleState(next);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  return {
    locale,
    dict: DICTIONARIES[locale] ?? en,
    setLocale: setActiveLocale,
  };
}
