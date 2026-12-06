import { getActiveLocale, getDict } from '@/i18n';

import { ApiError } from './api-client';

export type ErrorCopy = { title: string; message: string };

const TURKISH_HINT_RE = /[çğıöşüÇĞİÖŞÜ]|\b(hata|sunucu|bulunamad|gecersiz|gecersiz|eksik|lütfen|lutfen|tekrar|yetki|oturum|parola)\b/i;

function resolveLocalizedTitle(fallbackTitle: string, code?: string): string {
  const locale = getActiveLocale();
  if (locale === 'tr') return fallbackTitle;
  const e = getDict(locale).errors;
  if (!code) return e.genericTitle;
  if (code.includes('LOGIN')) return e.loginFailedTitle;
  if (code.includes('SIGNUP')) return e.signupFailedTitle;
  if (code.endsWith('_LOAD')) return e.loadFailedTitle;
  if (code.endsWith('_SAVE')) return e.saveFailedTitle;
  return e.actionFailedTitle;
}

/**
 * Bir hatayi kullaniciya gosterilecek baslik + mesaja cevirir.
 * Aktif uygulama diline gore (12 dil) lokalize edilmis metin dondurur.
 */
export function describeError(err: unknown, fallbackTitle: string, code?: string): ErrorCopy {
  const locale = getActiveLocale();
  const e = getDict(locale).errors;
  const title = resolveLocalizedTitle(fallbackTitle, code);

  if (err instanceof ApiError) {
    if (err.code === 'TIMEOUT') {
      return { title: e.networkTitle, message: e.timeoutMessage };
    }
    if (err.code === 'NETWORK_ERROR') {
      return { title: e.networkTitle, message: e.networkMessage };
    }
    if (err.code === 'CONFIG_ERROR') {
      return { title: e.configTitle, message: locale === 'tr' ? err.message : e.genericMessage };
    }
    if (err.status >= 500) {
      return { title: e.serverTitle, message: e.serverMessage };
    }
    if (err.status === 429) {
      return { title: e.rateLimitTitle, message: e.rateLimitMessage };
    }
    const rawMsg = (err.message || '').trim();
    if (locale !== 'tr' && (!rawMsg || TURKISH_HINT_RE.test(rawMsg))) {
      return { title, message: e.genericMessage };
    }
    return { title, message: rawMsg || e.genericMessage };
  }

  return { title, message: e.genericMessage };
}
