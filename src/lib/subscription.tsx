/* eslint-disable @typescript-eslint/no-require-imports */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, Platform } from 'react-native';

import { getActiveLocale, getDict, useI18n } from '@/i18n';

import { preloadInterstitialAd } from './ads';
import { getPaywallVariant, setAnalyticsSubscriptionStatus, trackEvent, trackPaywallExposure } from './analytics';
import { dismissPlayReviewPrompt, isPlayReviewPromptVisible } from './play-review';
import {
  getRevenueCatApiKey,
  identifyRevenueCatUser,
  isPurchasesConfigured,
  isPurchasesTransitionInFlight,
  logOutRevenueCat,
  syncRevenueCatLocale,
} from './purchases-session';
import { useSession } from './session';
import { isLikelyInTurkey, isNoExamStudent } from './student-mode';

/** Yurt disi / Odak Modu kullanicilari icin RevenueCat'te olusturulacak ozel Offering kimligi. */
export const FOCUS_GLOBAL_OFFERING_ID = 'focus_global';

export const PRO_ENTITLEMENT_ID = 'pro';
const EXPIRATION_CLOCK_SKEW_MS = 5 * 60 * 1000;
const FOREGROUND_REFRESH_MIN_INTERVAL_MS = 60 * 1000;

function checkHasPro(info: any): boolean {
  const entitlement = info?.entitlements?.active?.[PRO_ENTITLEMENT_ID];
  if (entitlement?.isActive !== true) return false;
  if (typeof entitlement.expirationDateMillis === 'number') {
    if (Date.now() > entitlement.expirationDateMillis + EXPIRATION_CLOCK_SKEW_MS) {
      return false;
    }
  }
  return true;
}

/** Paywall'un nereden açıldığı; tüm paywall olaylarına `source` olarak eklenir. */
export type PaywallSource =
  | 'question_quota'
  | 'question_choice'
  | 'ai_quota'
  | 'ai_choice'
  | 'ai_badge'
  | 'ai_auto_plan'
  | 'duo_host'
  | 'stats_weekly_limit'
  | 'first_focus'
  | 'mock_exam'
  | 'home_analysis'
  | 'profile_badge'
  | 'profile_banner'
  | 'settings';

type SubscriptionContextValue = {
  isPro: boolean;
  loading: boolean;
  presentPaywall: (source?: PaywallSource) => Promise<boolean>;
  /** Hak bitince dogrudan magaza paywall ekranini acar. Pro olduysa true. */
  openProOffer: (source: PaywallSource) => Promise<boolean>;
  restorePurchases: () => Promise<boolean>;
  refreshSubscription: () => Promise<void>;
};

const SubscriptionContext = createContext<SubscriptionContextValue | null>(null);

export function SubscriptionProvider({ children }: { children: React.ReactNode }) {
  const { user, loading: sessionLoading } = useSession();
  const { locale } = useI18n();
  const currentUserId = user?.id ? String(user.id) : null;
  const userGrade = user?.grade ?? null;
  const hasApiKey = Platform.OS !== 'web' && Boolean(getRevenueCatApiKey());

  // Pro durumu hangi kullanici kimligine aitse onunla birlikte saklanir;
  // hesap degistiginde veya cikis yapildiginda tek kare bile onceki kullanicinin Pro durumu gorunmez.
  const [proState, setProState] = useState<{ userId: string | null; active: boolean }>({
    userId: null,
    active: false,
  });
  const [resolvedUserId, setResolvedUserId] = useState<string | null>(null);
  const [sdkReady, setSdkReady] = useState(() => isPurchasesConfigured());
  const activeUserIdRef = useRef<string | null>(null);
  const lastForegroundRefreshRef = useRef<number>(0);
  const paywallInFlightRef = useRef(false);

  const isPro = Boolean(currentUserId && proState.userId === currentUserId && proState.active);
  const loading = hasApiKey && (sessionLoading || (Boolean(currentUserId) && resolvedUserId !== currentUserId));

  // 1. Oturum acildiginda RevenueCat'i dogrudan kullanici ID'si ile ilklendir / esle.
  // Anonim oturum olusturulmaz ve otomatik syncPurchases() cagrilmaz (cihaz makbuzu sizintisini onler).
  useEffect(() => {
    if (Platform.OS === 'web' || sessionLoading) {
      return;
    }

    if (!hasApiKey) {
      activeUserIdRef.current = null;
      preloadInterstitialAd(false);
      return;
    }

    let cancelled = false;
    activeUserIdRef.current = currentUserId;

    if (!currentUserId) {
      void logOutRevenueCat();
      return;
    }

    identifyRevenueCatUser(currentUserId)
      .then(({ customerInfo }) => {
        if (cancelled || activeUserIdRef.current !== currentUserId) return;
        setSdkReady(isPurchasesConfigured());
        const hasPro = checkHasPro(customerInfo);
        setProState({ userId: currentUserId, active: hasPro });
        setAnalyticsSubscriptionStatus(currentUserId, hasPro);
        if (!hasPro) {
          preloadInterstitialAd(false);
        }
      })
      .catch(() => {
        if (cancelled || activeUserIdRef.current !== currentUserId) return;
        setSdkReady(isPurchasesConfigured());
        setProState({ userId: currentUserId, active: false });
        preloadInterstitialAd(false);
      })
      .finally(() => {
        if (!cancelled && activeUserIdRef.current === currentUserId) {
          setResolvedUserId(currentUserId);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [currentUserId, sessionLoading, hasApiKey]);

  // 2. SDK hazir oldugunda abonelik degisikliklerini dinle ve uygulama one geldiginde tazele
  // (Google Play / App Store uzerinde yenileme, iptal veya odeme sorunu yasandiginda aninda senkronize olur)
  useEffect(() => {
    if (Platform.OS === 'web' || !sdkReady) return;

    let appStateSub: { remove: () => void } | null = null;
    try {
      const Purchases = require('react-native-purchases').default;
      const listener = (info: any) => {
        const uid = activeUserIdRef.current;
        if (!uid || isPurchasesTransitionInFlight()) {
          return;
        }
        const hasPro = checkHasPro(info);
        setProState({ userId: uid, active: hasPro });
      };
      Purchases.addCustomerInfoUpdateListener(listener);

      appStateSub = AppState.addEventListener('change', (nextState) => {
        if (nextState !== 'active') return;
        const uid = activeUserIdRef.current;
        if (!uid || isPurchasesTransitionInFlight()) return;
        const now = Date.now();
        if (now - lastForegroundRefreshRef.current < FOREGROUND_REFRESH_MIN_INTERVAL_MS) return;
        lastForegroundRefreshRef.current = now;

        Purchases.getCustomerInfo()
          .then((info: any) => {
            if (activeUserIdRef.current !== uid || isPurchasesTransitionInFlight()) return;
            const hasPro = checkHasPro(info);
            setProState({ userId: uid, active: hasPro });
          })
          .catch(() => {});
      });

      return () => {
        appStateSub?.remove();
        try {
          Purchases.removeCustomerInfoUpdateListener(listener);
        } catch {}
      };
    } catch {
      appStateSub?.remove();
      return;
    }
  }, [sdkReady]);

  // 3. Durumu manuel tazeleyici
  const refreshSubscription = useCallback(async () => {
    const uid = activeUserIdRef.current;
    if (Platform.OS === 'web' || !sdkReady || !uid) return;
    try {
      const Purchases = require('react-native-purchases').default;
      const info = await Purchases.getCustomerInfo();
      if (activeUserIdRef.current !== uid || isPurchasesTransitionInFlight()) return;
      const hasPro = checkHasPro(info);
      setProState({ userId: uid, active: hasPro });
      if (!hasPro) {
        preloadInterstitialAd(false);
      }
    } catch {}
  }, [sdkReady]);

  // Dil veya mod degistiginde RevenueCat UI dilini ve targeting ozelliklerini aninda senkronla.
  useEffect(() => {
    if (!sdkReady || Platform.OS === 'web') return;
    void syncRevenueCatLocale(locale);
    try {
      const Purchases = require('react-native-purchases').default;
      const inTurkey = isLikelyInTurkey();
      const focusMode = !inTurkey || isNoExamStudent(userGrade);
      Purchases.setAttributes({
        app_locale: locale,
        app_mode: focusMode ? 'focus' : 'exam',
        region_bucket: inTurkey ? 'TR' : 'GLOBAL',
      });
    } catch {
      // sessizce devam
    }
  }, [sdkReady, locale, userGrade]);

  // 4. Paywall acma fonksiyonu (RevenueCat Dashboard uzerinde tasarlanan Paywall)
  const presentPaywall = useCallback(async (source?: PaywallSource): Promise<boolean> => {
    if (Platform.OS === 'web' || !currentUserId) return false;
    if (isPro) return true;
    if (paywallInFlightRef.current) return false;
    const eventProps = { source: source ?? 'unknown', paywall_variant: getPaywallVariant() };

    if (!sdkReady) {
      const e = getDict(getActiveLocale()).errors;
      Alert.alert(e.subPreparingTitle, e.subPreparingMsg);
      return false;
    }

    paywallInFlightRef.current = true;
    try {
      // iOS'ta acik React Native <Modal> (ornegin degerlendirme popup'i) varken
      // native RevenueCat Paywall sunumu UIKit'i kilitleyebilir; once kapat.
      if (isPlayReviewPromptVisible()) {
        void dismissPlayReviewPrompt();
        if (Platform.OS === 'ios') {
          await new Promise((r) => setTimeout(r, 350));
        }
      }

      const RevenueCatUI = require('react-native-purchases-ui').default;
      const { PAYWALL_RESULT } = require('react-native-purchases-ui');
      const Purchases = require('react-native-purchases').default;

      await syncRevenueCatLocale(getActiveLocale());

      try {
        const preInfo = await Purchases.getCustomerInfo();
        if (activeUserIdRef.current !== currentUserId) return false;
        if (checkHasPro(preInfo)) {
          setProState({ userId: currentUserId, active: true });
          return true;
        }
      } catch {}

      // Yurt disi veya Odak Modu kullanicilarinda `focus_global` offering'i varsa onu ac;
      // Dashboard'da henuz tanimli degilse varsayilan (current) offering'e dus.
      let targetOffering: any = undefined;
      const useFocusGlobal = !isLikelyInTurkey() || isNoExamStudent(userGrade);
      if (useFocusGlobal) {
        try {
          const offerings = await Purchases.getOfferings();
          targetOffering = offerings?.all?.[FOCUS_GLOBAL_OFFERING_ID] ?? undefined;
        } catch {}
      }

      trackEvent('paywall_opened', {
        ...eventProps,
        offering: targetOffering?.identifier ?? 'current',
        locale: getActiveLocale(),
      });
      const result = await RevenueCatUI.presentPaywall({
        displayCloseButton: true,
        ...(targetOffering ? { offering: targetOffering } : {}),
      });
      if (result === PAYWALL_RESULT.PURCHASED || result === PAYWALL_RESULT.RESTORED) {
        const info = await Purchases.getCustomerInfo();
        if (activeUserIdRef.current !== currentUserId) return false;
        const hasPro = checkHasPro(info);
        setProState({ userId: currentUserId, active: hasPro });
        setAnalyticsSubscriptionStatus(currentUserId, hasPro);
        trackEvent(result === PAYWALL_RESULT.PURCHASED ? 'paywall_purchased' : 'paywall_restored', {
          ...eventProps,
          is_pro: hasPro,
        });
        return hasPro;
      }

      if (result === PAYWALL_RESULT.ERROR) {
        trackEvent('paywall_error', eventProps);
        const e = getDict(getActiveLocale()).errors;
        Alert.alert(e.subLoadFailedTitle, e.subLoadFailedMsg);
      } else {
        trackEvent('paywall_dismissed', eventProps);
      }
      return false;
    } catch {
      const e = getDict(getActiveLocale()).errors;
      Alert.alert(e.subLoadFailedTitle, e.subLoadFailedMsg);
      return false;
    } finally {
      paywallInFlightRef.current = false;
    }
  }, [isPro, sdkReady, currentUserId, userGrade]);

  // 5. Ara fayda sayfasi kaldirildi — hak bitince dogrudan RevenueCat paywall acilir.
  const openProOffer = useCallback(
    async (source: PaywallSource): Promise<boolean> => {
      if (Platform.OS === 'web' || !currentUserId) return false;
      if (isPro) return true;
      trackPaywallExposure(source);
      return presentPaywall(source);
    },
    [currentUserId, isPro, presentPaywall]
  );

  // 6. Satin alimlari geri yukleme fonksiyonu (yalnizca kullanici acikca talep ettiginde)
  const restorePurchases = useCallback(async (): Promise<boolean> => {
    if (Platform.OS === 'web' || !sdkReady || !currentUserId) return false;

    try {
      const Purchases = require('react-native-purchases').default;
      const info = await Purchases.restorePurchases();
      if (activeUserIdRef.current !== currentUserId) return false;
      const hasPro = checkHasPro(info);
      setProState({ userId: currentUserId, active: hasPro });
      setAnalyticsSubscriptionStatus(currentUserId, hasPro);
      trackEvent('purchases_restored', { is_pro: hasPro });
      return hasPro;
    } catch (err) {
      throw err;
    }
  }, [sdkReady, currentUserId]);

  const value = useMemo(
    () => ({
      isPro,
      loading,
      presentPaywall,
      openProOffer,
      restorePurchases,
      refreshSubscription,
    }),
    [isPro, loading, presentPaywall, openProOffer, restorePurchases, refreshSubscription]
  );

  return <SubscriptionContext.Provider value={value}>{children}</SubscriptionContext.Provider>;
}

/** Geriye donuk uyumluluk: ara fayda sayfasi kaldirildigi icin bos doner. */
export function ProOfferHost() {
  return null;
}

export function useSubscription(): SubscriptionContextValue {
  const ctx = useContext(SubscriptionContext);
  if (!ctx) {
    throw new Error('useSubscription, SubscriptionProvider icinde kullanilmali');
  }
  return ctx;
}
