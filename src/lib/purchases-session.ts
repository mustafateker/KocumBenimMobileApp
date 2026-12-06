/* eslint-disable @typescript-eslint/no-require-imports */
import { Platform } from 'react-native';

import { getActiveLocale, type AppLocale } from '@/i18n';

const BCP47_BY_LOCALE: Record<AppLocale, string> = {
  tr: 'tr-TR',
  en: 'en-US',
  de: 'de-DE',
  fr: 'fr-FR',
  es: 'es-ES',
  it: 'it-IT',
  pt: 'pt-BR',
  ru: 'ru-RU',
  pl: 'pl-PL',
  cs: 'cs-CZ',
  ja: 'ja-JP',
  ko: 'ko-KR',
};

export function toRevenueCatLocale(locale: AppLocale = getActiveLocale()): string {
  return BCP47_BY_LOCALE[locale] ?? 'en-US';
}

export async function syncRevenueCatLocale(locale: AppLocale = getActiveLocale()): Promise<void> {
  if (Platform.OS === 'web' || !purchasesConfigured) return;
  try {
    const Purchases = require('react-native-purchases').default;
    if (typeof Purchases.overridePreferredLocale === 'function') {
      await Purchases.overridePreferredLocale(toRevenueCatLocale(locale));
    }
  } catch {
    // sessizce devam
  }
}

let purchasesConfigured = false;
let authQueue: Promise<void> = Promise.resolve();
let transitionInFlight = false;

export function isPurchasesConfigured(): boolean {
  return purchasesConfigured;
}

export function isPurchasesTransitionInFlight(): boolean {
  return transitionInFlight;
}

export function getRevenueCatApiKey(): string | null {
  if (Platform.OS === 'ios') {
    return process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY?.trim() || null;
  }
  if (Platform.OS === 'android') {
    return process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY?.trim() || null;
  }
  return null;
}

/**
 * RevenueCat configure / logIn / logOut cagrilarini sirali calistirir.
 * Cikis ve yeni hesap girisi arasindaki yaris durumlarini (race condition) engeller.
 */
export function enqueuePurchasesAuth<T>(task: () => Promise<T>): Promise<T> {
  const run = async () => {
    transitionInFlight = true;
    try {
      return await task();
    } finally {
      transitionInFlight = false;
    }
  };

  const result = authQueue.then(run, run);
  authQueue = result.then(
    () => undefined,
    () => undefined
  );
  return result;
}

/**
 * RevenueCat SDK'yi verilen kullanici kimligiyle ilklendirir veya mevcut SDK oturumunu
 * bu kullaniciya gecirir. Anonim oturum olusturulmadan dogrudan appUserID ile baslar.
 */
export function identifyRevenueCatUser(appUserID: string): Promise<{ configuredNow: boolean; customerInfo: any }> {
  return enqueuePurchasesAuth(async () => {
    if (Platform.OS === 'web') {
      return { configuredNow: false, customerInfo: null };
    }
    const apiKey = getRevenueCatApiKey();
    if (!apiKey) {
      return { configuredNow: false, customerInfo: null };
    }

    const Purchases = require('react-native-purchases').default;
    if (!purchasesConfigured) {
      Purchases.setLogHandler(() => {});
      Purchases.configure({
        apiKey,
        appUserID,
        preferredUILocaleOverride: toRevenueCatLocale(getActiveLocale()),
      });
      purchasesConfigured = true;
      const customerInfo = await Purchases.getCustomerInfo();
      return { configuredNow: true, customerInfo };
    }

    const loginRes = await Purchases.logIn(appUserID);
    await syncRevenueCatLocale(getActiveLocale());
    const customerInfo = loginRes?.customerInfo ?? (await Purchases.getCustomerInfo());
    return { configuredNow: false, customerInfo };
  });
}

/**
 * Oturum kapatilirken RevenueCat kullanici oturumunu guvenle sifirlar.
 * Yeni hesap acilmadan once onceki hesabin abonelik onbelleginin tasinmasini engeller.
 */
export function logOutRevenueCat(): Promise<void> {
  return enqueuePurchasesAuth(async () => {
    if (Platform.OS === 'web' || !purchasesConfigured) return;
    try {
      const Purchases = require('react-native-purchases').default;
      const isAnon: boolean = await Purchases.isAnonymous();
      if (!isAnon) {
        await Purchases.logOut();
      }
    } catch {
      // Cikis akisini kilitleme; bir sonraki giriste logIn ile yeniden senkronize edilir.
    }
  });
}
