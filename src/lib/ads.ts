/* eslint-disable @typescript-eslint/no-require-imports */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const STORAGE_KEY_LAST_SHOWN = 'kocumbenim.ads.lastShownAt';
export const AD_COOLDOWN_MS = 20 * 60 * 1000; // 20 dakika bekleme suresi (kullanici deneyimini korumak icin)

export type AdPlacement =
  | 'pomodoro_start'
  | 'pomodoro_exit'
  | 'stats_open'
  | 'questions_open'
  | 'plan_save'
  | 'mock_exam_save';

let lastShownAtMemory: number | null = null;
let isLoaded = false;
let isLoading = false;
let isShowing = false;
let interstitialAdInstance: any = null;
let unsubscribeLoaded: (() => void) | null = null;
let unsubscribeClosed: (() => void) | null = null;
let unsubscribeError: (() => void) | null = null;
let adsInitPromise: Promise<void> | null = null;

// Odullu (Rewarded) video reklam durumu
let rewardedAdInstance: any = null;
let isRewardedLoaded = false;
let isRewardedLoading = false;
let isRewardedShowing = false;
let unsubRewardedLoaded: (() => void) | null = null;
let unsubRewardedError: (() => void) | null = null;
const rewardedReadyListeners = new Set<(ready: boolean) => void>();

function notifyRewardedReady(ready: boolean): void {
  rewardedReadyListeners.forEach((fn) => {
    try {
      fn(ready);
    } catch {}
  });
}

export function isRewardedAdReady(): boolean {
  return isRewardedLoaded && Boolean(rewardedAdInstance);
}

export function subscribeRewardedAdReady(listener: (ready: boolean) => void): () => void {
  rewardedReadyListeners.add(listener);
  return () => {
    rewardedReadyListeners.delete(listener);
  };
}

export type RewardedAdResult = {
  rewarded: boolean;
  reason?: 'pro' | 'not_configured' | 'unavailable' | 'dismissed' | 'error';
  errorCode?: string;
};

async function initMobileAdsSdk(): Promise<void> {
  try {
    const mobileAdsModule = require('react-native-google-mobile-ads');
    const mobileAds = mobileAdsModule.default;
    const MaxAdContentRating = mobileAdsModule.MaxAdContentRating;
    if (MaxAdContentRating) {
      await mobileAds()
        .setRequestConfiguration({
          maxAdContentRating: MaxAdContentRating.PG,
          tagForUnderAgeOfConsent: true,
        })
        .catch(() => { });
    }
    await mobileAds().initialize();
  } catch {
    // Reklam SDK ilklendirme hatasi uygulama akisini engellemez
  }
}

export async function ensureAdsInitialized(): Promise<void> {
  if (Platform.OS === 'web') return;
  if (!adsInitPromise) {
    adsInitPromise = initMobileAdsSdk();
  }
  return adsInitPromise;
}

export function cleanupInterstitialAd(): void {
  unsubscribeLoaded?.();
  unsubscribeClosed?.();
  unsubscribeError?.();
  unsubscribeLoaded = null;
  unsubscribeClosed = null;
  unsubscribeError = null;
  interstitialAdInstance = null;
  isLoaded = false;
  isLoading = false;
}

async function getLastShownAt(): Promise<number> {
  if (lastShownAtMemory !== null) {
    return lastShownAtMemory;
  }
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY_LAST_SHOWN);
    const parsed = raw ? parseInt(raw, 10) : 0;
    lastShownAtMemory = isNaN(parsed) ? 0 : parsed;
    return lastShownAtMemory;
  } catch {
    lastShownAtMemory = 0;
    return 0;
  }
}

async function setLastShownAt(timestamp: number): Promise<void> {
  lastShownAtMemory = timestamp;
  try {
    await AsyncStorage.setItem(STORAGE_KEY_LAST_SHOWN, String(timestamp));
  } catch {
    // Depolama hatasi akisi engellemez
  }
}

function getAdUnitId(): string {
  if (Platform.OS === 'web') return '';
  try {
    if (__DEV__) {
      const { TestIds } = require('react-native-google-mobile-ads');
      return TestIds.INTERSTITIAL;
    }
    const isIos = Platform.OS === 'ios';
    const releaseId = isIos
      ? process.env.EXPO_PUBLIC_ADMOB_IOS_INTERSTITIAL_ID
      : process.env.EXPO_PUBLIC_ADMOB_ANDROID_INTERSTITIAL_ID;
    // Canli derlemede ID tanimli degilse ASLA TestIds'e dusme; reklami sessizce atla
    return releaseId && releaseId.trim().length > 0 ? releaseId.trim() : '';
  } catch {
    return '';
  }
}

export function getBannerAdUnitId(): string {
  if (Platform.OS === 'web') return '';
  try {
    if (__DEV__) {
      const { TestIds } = require('react-native-google-mobile-ads');
      return TestIds.ADAPTIVE_BANNER;
    }
    const isIos = Platform.OS === 'ios';
    const releaseId = isIos
      ? process.env.EXPO_PUBLIC_ADMOB_IOS_BANNER_ID
      : process.env.EXPO_PUBLIC_ADMOB_ANDROID_BANNER_ID;
    // Canli derlemede ID tanimli degilse ASLA TestIds'e dusme; banner'i gizle
    return releaseId && releaseId.trim().length > 0 ? releaseId.trim() : '';
  } catch {
    return '';
  }
}

export function getRewardedAdUnitId(): string {
  if (Platform.OS === 'web') return '';
  try {
    if (__DEV__) {
      const { TestIds } = require('react-native-google-mobile-ads');
      return TestIds.REWARDED;
    }
    const isIos = Platform.OS === 'ios';
    const releaseId = isIos
      ? process.env.EXPO_PUBLIC_ADMOB_IOS_REWARDED_ID
      : process.env.EXPO_PUBLIC_ADMOB_ANDROID_REWARDED_ID;
    // Canli derlemede ID tanimli degilse ASLA TestIds'e dusme
    return releaseId && releaseId.trim().length > 0 ? releaseId.trim() : '';
  } catch {
    return '';
  }
}

function cleanupRewardedAd(): void {
  const wasLoaded = isRewardedLoaded;
  unsubRewardedLoaded?.();
  unsubRewardedError?.();
  unsubRewardedLoaded = null;
  unsubRewardedError = null;
  rewardedAdInstance = null;
  isRewardedLoaded = false;
  isRewardedLoading = false;
  if (wasLoaded) {
    notifyRewardedReady(false);
  }
}

export function preloadRewardedAd(isPro = false): void {
  if (isPro || Platform.OS === 'web') return;
  if (isRewardedLoaded || isRewardedLoading || isRewardedShowing) return;

  const unitId = getRewardedAdUnitId();
  if (!unitId) return;

  ensureAdsInitialized()
    .then(() => {
      if (isRewardedLoaded || isRewardedLoading || isRewardedShowing) return;
      try {
        const { RewardedAd, RewardedAdEventType, AdEventType } = require('react-native-google-mobile-ads');
        cleanupRewardedAd();

        const ad = RewardedAd.createForAdRequest(unitId, {
          requestNonPersonalizedAdsOnly: true,
        });
        rewardedAdInstance = ad;
        isRewardedLoading = true;

        unsubRewardedLoaded = ad.addAdEventListener(RewardedAdEventType.LOADED, () => {
          isRewardedLoaded = true;
          isRewardedLoading = false;
          notifyRewardedReady(true);
        });

        unsubRewardedError = ad.addAdEventListener(AdEventType.ERROR, () => {
          cleanupRewardedAd();
        });

        ad.load();
      } catch {
        cleanupRewardedAd();
      }
    })
    .catch(() => { });
}

/**
 * Kullanicinin istegiyle odullu video reklam (Rewarded Video) gosterir.
 * Kullanici videoyu sonuna kadar izleyip odul kazanirsa `{ rewarded: true }` doner.
 */
export async function showRewardedAd(isPro = false): Promise<RewardedAdResult> {
  if (isPro) return { rewarded: true, reason: 'pro' };
  if (Platform.OS === 'web') return { rewarded: false, reason: 'unavailable' };
  if (isRewardedShowing) return { rewarded: false, reason: 'unavailable' };

  const unitId = getRewardedAdUnitId();
  if (!unitId) {
    return { rewarded: false, reason: 'not_configured' };
  }

  await ensureAdsInitialized();
  isRewardedShowing = true;

  return new Promise<RewardedAdResult>((resolve) => {
    let settled = false;
    let earnedReward = false;
    let loadTimeoutId: ReturnType<typeof setTimeout> | null = null;
    let unsubLoadedLocal: (() => void) | null = null;
    let unsubEarned: (() => void) | null = null;
    let unsubClosed: (() => void) | null = null;
    let unsubErrorLocal: (() => void) | null = null;

    const cleanupLocal = () => {
      if (loadTimeoutId) {
        clearTimeout(loadTimeoutId);
        loadTimeoutId = null;
      }
      try {
        unsubLoadedLocal?.();
        unsubEarned?.();
        unsubClosed?.();
        unsubErrorLocal?.();
      } catch { }
      unsubLoadedLocal = null;
      unsubEarned = null;
      unsubClosed = null;
      unsubErrorLocal = null;
    };

    const finish = (result: RewardedAdResult) => {
      if (settled) return;
      settled = true;
      isRewardedShowing = false;
      cleanupLocal();
      cleanupRewardedAd();
      setTimeout(() => {
        preloadRewardedAd(false);
      }, 1000);
      resolve(result);
    };

    try {
      const { RewardedAd, RewardedAdEventType, AdEventType } = require('react-native-google-mobile-ads');

      const attachAndShow = (ad: any) => {
        unsubEarned = ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => {
          earnedReward = true;
        });

        unsubClosed = ad.addAdEventListener(AdEventType.CLOSED, () => {
          finish({
            rewarded: earnedReward,
            reason: earnedReward ? undefined : 'dismissed',
          });
        });

        unsubErrorLocal = ad.addAdEventListener(AdEventType.ERROR, (err: any) => {
          const code = err?.code ? String(err.code) : undefined;
          finish({ rewarded: false, reason: 'unavailable', errorCode: code });
        });

        ad.show().catch((err: any) => {
          const code = err?.code ? String(err.code) : 'show-failed';
          finish({ rewarded: false, reason: 'error', errorCode: code });
        });
      };

      const loadFreshAndShow = (attempt: number) => {
        cleanupLocal();
        cleanupRewardedAd();
        const freshAd = RewardedAd.createForAdRequest(unitId, {
          requestNonPersonalizedAdsOnly: true,
        });
        rewardedAdInstance = freshAd;

        loadTimeoutId = setTimeout(() => {
          finish({ rewarded: false, reason: 'unavailable', errorCode: 'timeout' });
        }, 12000);

        unsubLoadedLocal = freshAd.addAdEventListener(RewardedAdEventType.LOADED, () => {
          if (loadTimeoutId) {
            clearTimeout(loadTimeoutId);
            loadTimeoutId = null;
          }
          unsubLoadedLocal?.();
          unsubLoadedLocal = null;
          unsubErrorLocal?.();
          unsubErrorLocal = null;
          attachAndShow(freshAd);
        });

        unsubErrorLocal = freshAd.addAdEventListener(AdEventType.ERROR, (err: any) => {
          const code = err?.code ? String(err.code) : 'load-error';
          if (attempt < 1) {
            cleanupLocal();
            cleanupRewardedAd();
            loadTimeoutId = setTimeout(() => {
              if (!settled) loadFreshAndShow(attempt + 1);
            }, 1200);
            return;
          }
          finish({ rewarded: false, reason: 'unavailable', errorCode: code });
        });

        freshAd.load();
      };

      if (rewardedAdInstance && isRewardedLoaded) {
        const readyAd = rewardedAdInstance;
        unsubRewardedLoaded?.();
        unsubRewardedError?.();
        unsubRewardedLoaded = null;
        unsubRewardedError = null;
        isRewardedLoaded = false;
        isRewardedLoading = false;
        notifyRewardedReady(false);
        attachAndShow(readyAd);
        return;
      }

      // Halihazirda yuklenmekte olan bir RewardedAd varsa iptal etme, onun bitmesini bekle
      if (rewardedAdInstance && isRewardedLoading) {
        const inflightAd = rewardedAdInstance;
        unsubRewardedLoaded?.();
        unsubRewardedError?.();
        unsubRewardedLoaded = null;
        unsubRewardedError = null;
        isRewardedLoading = false;

        loadTimeoutId = setTimeout(() => {
          finish({ rewarded: false, reason: 'unavailable', errorCode: 'timeout' });
        }, 12000);

        unsubLoadedLocal = inflightAd.addAdEventListener(RewardedAdEventType.LOADED, () => {
          if (loadTimeoutId) {
            clearTimeout(loadTimeoutId);
            loadTimeoutId = null;
          }
          unsubLoadedLocal?.();
          unsubLoadedLocal = null;
          unsubErrorLocal?.();
          unsubErrorLocal = null;
          attachAndShow(inflightAd);
        });

        unsubErrorLocal = inflightAd.addAdEventListener(AdEventType.ERROR, () => {
          loadFreshAndShow(1);
        });
        return;
      }

      loadFreshAndShow(0);
    } catch (err: any) {
      const code = err?.code ? String(err.code) : 'exception';
      finish({ rewarded: false, reason: 'error', errorCode: code });
    }
  });
}

function setupInterstitialAd() {
  if (Platform.OS === 'web') return null;
  if (interstitialAdInstance) return interstitialAdInstance;

  try {
    const { InterstitialAd, AdEventType } = require('react-native-google-mobile-ads');
    const unitId = getAdUnitId();
    if (!unitId) return null;

    interstitialAdInstance = InterstitialAd.createForAdRequest(unitId, {
      requestNonPersonalizedAdsOnly: true,
    });

    unsubscribeLoaded = interstitialAdInstance.addAdEventListener(AdEventType.LOADED, () => {
      isLoaded = true;
      isLoading = false;
    });

    unsubscribeError = interstitialAdInstance.addAdEventListener(AdEventType.ERROR, () => {
      isLoaded = false;
      isLoading = false;
    });

    unsubscribeClosed = interstitialAdInstance.addAdEventListener(AdEventType.CLOSED, () => {
      isLoaded = false;
      isLoading = false;
      // Sonraki seans icin arka planda yeniden yukle
      setTimeout(() => {
        preloadInterstitialAd(false);
      }, 5000);
    });

    return interstitialAdInstance;
  } catch {
    return null;
  }
}

export function preloadInterstitialAd(isPro = false): void {
  if (isPro || Platform.OS === 'web') return;
  if (isLoaded || isLoading) return;

  // Ilk acilista UI thread'i ve acilis animasyonunu kilitlememesi icin AdMob ilklendirmesini 2 saniye erteliyoruz
  setTimeout(() => {
    ensureAdsInitialized()
      .then(() => {
        if (isLoaded || isLoading) return;
        try {
          const ad = setupInterstitialAd();
          if (!ad) return;
          isLoading = true;
          ad.load();
        } catch {
          isLoading = false;
          isLoaded = false;
        }
      })
      .catch(() => { });
  }, 2000);
}

export async function isAdCooldownActive(): Promise<boolean> {
  const lastShown = await getLastShownAt();
  if (lastShown === 0) return false;
  return Date.now() - lastShown < AD_COOLDOWN_MS;
}

export async function getRemainingCooldownSeconds(): Promise<number> {
  const lastShown = await getLastShownAt();
  if (lastShown === 0) return 0;
  const diff = Date.now() - lastShown;
  if (diff >= AD_COOLDOWN_MS) return 0;
  return Math.ceil((AD_COOLDOWN_MS - diff) / 1000);
}

export async function resetAdCooldownForTesting(): Promise<void> {
  lastShownAtMemory = 0;
  try {
    await AsyncStorage.removeItem(STORAGE_KEY_LAST_SHOWN);
  } catch { }
}

/**
 * Kullanici uygunsa (ucretsiz planda, 30 dk cooldown suresi dolmus ve reklam yuklenmis)
 * tam ekran gecis reklamini gosterir. Reklam kapandiginda veya hata olusursa resolve eder.
 * Kullaniciyi hicbir zaman ekranda bekletmez; reklam hazir degilse arka planda yukler ve aninda false doner.
 */
export async function showInterstitialIfEligible(
  placement: AdPlacement,
  isPro = false,
  options?: { bypassCooldown?: boolean }
): Promise<boolean> {
  if (isPro || Platform.OS === 'web' || isShowing) {
    return false;
  }

  // Cooldown kontrolu (20 dakika); manuel plan/deneme kaydi gibi aksiyonlarda atlanabilir
  if (!options?.bypassCooldown) {
    const inCooldown = await isAdCooldownActive();
    if (inCooldown) {
      return false;
    }
  }

  await ensureAdsInitialized();

  const ad = setupInterstitialAd();
  if (!ad || !isLoaded) {
    // Reklam hazir degil, sonraki firsat icin arkada yukle
    preloadInterstitialAd(false);
    return false;
  }

  isShowing = true;
  isLoaded = false;

  return new Promise<boolean>((resolve) => {
    let handled = false;
    let openTimeoutId: ReturnType<typeof setTimeout> | null = null;
    let onOpenedListener: (() => void) | null = null;
    let onClosedListener: (() => void) | null = null;
    let onErrorListener: (() => void) | null = null;

    const cleanup = () => {
      if (openTimeoutId) {
        clearTimeout(openTimeoutId);
        openTimeoutId = null;
      }
      try {
        if (onOpenedListener) onOpenedListener();
        if (onClosedListener) onClosedListener();
        if (onErrorListener) onErrorListener();
      } catch {
        // Dinleyici temizleme hatasi akisi engellemez
      }
      onOpenedListener = null;
      onClosedListener = null;
      onErrorListener = null;
    };

    const finish = (shown: boolean) => {
      if (handled) return;
      handled = true;
      isShowing = false;
      cleanup();
      cleanupInterstitialAd();
      if (shown) {
        setLastShownAt(Date.now());
      }
      setTimeout(() => {
        preloadInterstitialAd(false);
      }, 5000);
      resolve(shown);
    };

    try {
      const { AdEventType } = require('react-native-google-mobile-ads');

      // Reklam ekranda gercekten acildiginda acilis timeout'unu iptal et (uzun video reklamlar kesilmez)
      onOpenedListener = ad.addAdEventListener(AdEventType.OPENED, () => {
        if (openTimeoutId) {
          clearTimeout(openTimeoutId);
          openTimeoutId = null;
        }
      });

      // Reklam kullanici tarafindan kapatildiginda cooldown zamanini kaydet ve finish(true) yap
      onClosedListener = ad.addAdEventListener(AdEventType.CLOSED, () => {
        finish(true);
      });

      onErrorListener = ad.addAdEventListener(AdEventType.ERROR, () => {
        finish(false);
      });

      // Eger reklam 8 saniye icinde acilamazsa kullanici kilitlenmesin
      openTimeoutId = setTimeout(() => {
        finish(false);
      }, 8000);

      ad.show().catch(() => {
        finish(false);
      });
    } catch {
      finish(false);
    }
  });
}
