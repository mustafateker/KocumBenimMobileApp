/* eslint-disable @typescript-eslint/no-require-imports */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, Platform } from 'react-native';

import { preloadInterstitialAd } from './ads';
import { setAnalyticsSubscriptionStatus, trackEvent } from './analytics';
import {
  getRevenueCatApiKey,
  identifyRevenueCatUser,
  isPurchasesConfigured,
  isPurchasesTransitionInFlight,
  logOutRevenueCat,
} from './purchases-session';
import { useSession } from './session';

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

type SubscriptionContextValue = {
  isPro: boolean;
  loading: boolean;
  presentPaywall: () => Promise<boolean>;
  restorePurchases: () => Promise<boolean>;
  refreshSubscription: () => Promise<void>;
};

const SubscriptionContext = createContext<SubscriptionContextValue | null>(null);

export function SubscriptionProvider({ children }: { children: React.ReactNode }) {
  const { user, loading: sessionLoading } = useSession();
  const currentUserId = user?.id ? String(user.id) : null;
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

  // 4. Paywall acma fonksiyonu (RevenueCat Dashboard uzerinde tasarlanan Paywall)
  const presentPaywall = useCallback(async (): Promise<boolean> => {
    if (Platform.OS === 'web' || !currentUserId) return false;
    if (isPro) return true;

    if (!sdkReady) {
      Alert.alert(
        'Abonelik Servisi Hazırlanıyor',
        'Mağaza bağlantısı kuruluyor. Lütfen birkaç saniye sonra tekrar deneyin.'
      );
      return false;
    }

    try {
      const RevenueCatUI = require('react-native-purchases-ui').default;
      const { PAYWALL_RESULT } = require('react-native-purchases-ui');
      const Purchases = require('react-native-purchases').default;

      try {
        const preInfo = await Purchases.getCustomerInfo();
        if (activeUserIdRef.current !== currentUserId) return false;
        if (checkHasPro(preInfo)) {
          setProState({ userId: currentUserId, active: true });
          return true;
        }
      } catch {}

      trackEvent('paywall_opened');
      const result = await RevenueCatUI.presentPaywall({ displayCloseButton: true });
      if (result === PAYWALL_RESULT.PURCHASED || result === PAYWALL_RESULT.RESTORED) {
        const info = await Purchases.getCustomerInfo();
        if (activeUserIdRef.current !== currentUserId) return false;
        const hasPro = checkHasPro(info);
        setProState({ userId: currentUserId, active: hasPro });
        setAnalyticsSubscriptionStatus(currentUserId, hasPro);
        trackEvent(result === PAYWALL_RESULT.PURCHASED ? 'paywall_purchased' : 'paywall_restored', {
          is_pro: hasPro,
        });
        return hasPro;
      }

      if (result === PAYWALL_RESULT.ERROR) {
        trackEvent('paywall_error');
        Alert.alert(
          'Paketler Yüklenemedi',
          'Abonelik paketleri şu anda mağazadan alınamadı. Lütfen internet bağlantınızı kontrol edip tekrar deneyin.'
        );
      } else {
        trackEvent('paywall_dismissed');
      }
      return false;
    } catch {
      Alert.alert(
        'Paketler Yüklenemedi',
        'Abonelik paketleri şu anda mağazadan alınamadı. Lütfen internet bağlantınızı kontrol edip tekrar deneyin.'
      );
      return false;
    }
  }, [isPro, sdkReady, currentUserId]);

  // 5. Satin alimlari geri yukleme fonksiyonu (yalnizca kullanici acikca talep ettiginde)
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
      restorePurchases,
      refreshSubscription,
    }),
    [isPro, loading, presentPaywall, restorePurchases, refreshSubscription]
  );

  return (
    <SubscriptionContext.Provider value={value}>
      {children}
    </SubscriptionContext.Provider>
  );
}

export function useSubscription(): SubscriptionContextValue {
  const ctx = useContext(SubscriptionContext);
  if (!ctx) {
    throw new Error('useSubscription, SubscriptionProvider icinde kullanilmali');
  }
  return ctx;
}
