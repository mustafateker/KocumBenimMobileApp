/* eslint-disable @typescript-eslint/no-require-imports */
import { Platform } from 'react-native';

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
      Purchases.configure({ apiKey, appUserID });
      purchasesConfigured = true;
      const customerInfo = await Purchases.getCustomerInfo();
      return { configuredNow: true, customerInfo };
    }

    const loginRes = await Purchases.logIn(appUserID);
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
