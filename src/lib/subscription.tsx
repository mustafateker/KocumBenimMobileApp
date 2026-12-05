/* eslint-disable @typescript-eslint/no-require-imports */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, Platform } from 'react-native';

import { ProOfferSheet, type ProOfferContent, type TrialOffer } from '@/components/pro-offer-sheet';

import { preloadInterstitialAd } from './ads';
import { getPaywallVariant, setAnalyticsSubscriptionStatus, trackEvent, trackPaywallExposure } from './analytics';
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

/** Paywall'un nereden açıldığı; tüm paywall olaylarına `source` olarak eklenir. */
export type PaywallSource =
  | 'question_quota'
  | 'question_choice'
  | 'ai_quota'
  | 'ai_choice'
  | 'ai_badge'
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
  /**
   * Hak bitince: A/B testinin test kolunda önce bağlama özel fayda sayfası, öğrenci
   * isterse mağaza paywall'ı açılır; control kolunda doğrudan paywall. Pro olduysa true.
   */
  openProOffer: (source: PaywallSource, content: ProOfferContent) => Promise<boolean>;
  restorePurchases: () => Promise<boolean>;
  refreshSubscription: () => Promise<void>;
};

/** iOS'ta bir RN Modal kapanırken üstüne native paywall açılamaz; kapanış animasyonunu bekle. */
const MODAL_DISMISS_DELAY_MS = Platform.OS === 'ios' ? 350 : 0;

const PERIOD_UNIT_DAYS: Record<string, number> = { DAY: 1, WEEK: 7 };

function trialLength(unit: string | undefined, count: number): string | null {
  if (!unit || !(count > 0)) return null;
  if (unit in PERIOD_UNIT_DAYS) return `${count * PERIOD_UNIT_DAYS[unit]} gün`;
  if (unit === 'MONTH') return `${count} ay`;
  if (unit === 'YEAR') return `${count} yıl`;
  return null;
}

/** "P1M" -> "ay", "P3M" -> "3 ay" */
function billingPeriodLabel(iso?: string | null): string | null {
  const m = /^P(\d+)([DWMY])$/.exec(iso ?? '');
  if (!m) return null;
  const n = Number(m[1]);
  const unit = { D: 'gün', W: 'hafta', M: 'ay', Y: 'yıl' }[m[2] as 'D' | 'W' | 'M' | 'Y'];
  return n === 1 ? unit : `${n} ${unit}`;
}

/**
 * Mevcut teklifin (aylık paket öncelikli) ücretsiz denemesi. Yalnızca mağaza bu
 * kullanıcıya gerçekten deneme sunuyorsa döner: iOS'ta uygunluk sorulur, Android'de
 * Google Play uygun olmayan kullanıcıya deneme fazını zaten vermez.
 */
async function loadTrialOffer(): Promise<TrialOffer | null> {
  const Purchases = require('react-native-purchases').default;
  const offerings = await Purchases.getOfferings();
  const current = offerings?.current;
  const pkg = current?.monthly ?? current?.availablePackages?.[0];
  const product = pkg?.product;
  if (!product) return null;

  const period = billingPeriodLabel(product.subscriptionPeriod);
  const then = product.priceString ? `Sonra ${product.priceString}${period ? ` / ${period}` : ''}` : null;

  if (Platform.OS === 'android') {
    const free = product.defaultOption?.freePhase;
    const length = free ? trialLength(free.billingPeriod?.unit, (free.billingPeriod?.value ?? 0) * (free.billingCycleCount ?? 1)) : null;
    return length ? { length, then } : null;
  }

  const intro = product.introPrice;
  if (!intro || intro.price !== 0) return null;
  const length = trialLength(intro.periodUnit, intro.periodNumberOfUnits * Math.max(1, intro.cycles ?? 1));
  if (!length) return null;
  const eligibility = await Purchases.checkTrialOrIntroductoryPriceEligibility([product.identifier]);
  const status = eligibility?.[product.identifier]?.status;
  if (status !== Purchases.INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_ELIGIBLE) return null;
  return { length, then };
}

const SubscriptionContext = createContext<SubscriptionContextValue | null>(null);

type OfferHostState = {
  visible: boolean;
  content: ProOfferContent | null;
  trial: TrialOffer | null;
  onUpgrade: () => void;
  onDismiss: () => void;
  activeHostId: number | null;
  registerHost: (id: number) => () => void;
};

const ProOfferHostContext = createContext<OfferHostState | null>(null);
let nextOfferHostId = 1;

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
  // Sayfa kapanirken icerik kaybolmasin (kayma animasyonu) diye son teklif ayrica tutulur.
  const [offer, setOffer] = useState<{ source: PaywallSource; content: ProOfferContent } | null>(null);
  const [offerOpen, setOfferOpen] = useState(false);
  const [trial, setTrial] = useState<TrialOffer | null>(null);
  const offerResolveRef = useRef<((upgraded: boolean) => void) | null>(null);
  const hostStackRef = useRef<number[]>([]);
  const [activeHostId, setActiveHostId] = useState<number | null>(null);

  const registerHost = useCallback((id: number) => {
    hostStackRef.current.push(id);
    setActiveHostId(id);
    return () => {
      hostStackRef.current = hostStackRef.current.filter((h) => h !== id);
      const next = hostStackRef.current[hostStackRef.current.length - 1] ?? null;
      setActiveHostId(next);
    };
  }, []);
  const trialLoadedRef = useRef(false);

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
  const presentPaywall = useCallback(async (source?: PaywallSource): Promise<boolean> => {
    if (Platform.OS === 'web' || !currentUserId) return false;
    if (isPro) return true;
    const eventProps = { source: source ?? 'unknown', paywall_variant: getPaywallVariant() };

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

      trackEvent('paywall_opened', eventProps);
      const result = await RevenueCatUI.presentPaywall({ displayCloseButton: true });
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
        Alert.alert(
          'Paketler Yüklenemedi',
          'Abonelik paketleri şu anda mağazadan alınamadı. Lütfen internet bağlantınızı kontrol edip tekrar deneyin.'
        );
      } else {
        trackEvent('paywall_dismissed', eventProps);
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

  // 5. Baglama ozel fayda sayfasi (A/B test kolu) ve ardindan paywall
  const ensureTrialLoaded = useCallback(() => {
    if (trialLoadedRef.current || !sdkReady) return;
    trialLoadedRef.current = true;
    loadTrialOffer()
      .then((t) => setTrial(t))
      .catch(() => {
        // Deneme bilgisi alinamazsa satir gosterilmez; bir sonraki teklifte yeniden denenir.
        trialLoadedRef.current = false;
      });
  }, [sdkReady]);

  // Sayfa ilk acildiginda deneme satiri sonradan belirip ziplamasin: Pro olmayan kullanicida onceden yukle.
  useEffect(() => {
    if (!loading && currentUserId && !isPro) ensureTrialLoaded();
  }, [loading, currentUserId, isPro, ensureTrialLoaded]);

  const openProOffer = useCallback(
    async (source: PaywallSource, content: ProOfferContent): Promise<boolean> => {
      if (Platform.OS === 'web' || !currentUserId) return false;
      if (isPro) return true;
      trackPaywallExposure(source);
      if (getPaywallVariant() === 'control') {
        return presentPaywall(source);
      }

      ensureTrialLoaded();

      // Acik kalmis eski bir teklif varsa (cift dokunma) onu kapat.
      offerResolveRef.current?.(false);
      trackEvent('pro_offer_shown', { source, paywall_variant: 'test' });
      return new Promise<boolean>((resolve) => {
        offerResolveRef.current = resolve;
        setOffer({ source, content });
        setOfferOpen(true);
      });
    },
    [currentUserId, isPro, presentPaywall, ensureTrialLoaded]
  );

  const settleOffer = useCallback((upgraded: boolean) => {
    const resolve = offerResolveRef.current;
    offerResolveRef.current = null;
    resolve?.(upgraded);
  }, []);

  const handleOfferUpgrade = useCallback(async () => {
    const current = offer;
    if (!current || !offerOpen) return;
    trackEvent('pro_offer_upgrade_tapped', { source: current.source, has_trial: Boolean(trial) });
    setOfferOpen(false);
    await new Promise((r) => setTimeout(r, MODAL_DISMISS_DELAY_MS));
    settleOffer(await presentPaywall(current.source));
  }, [offer, offerOpen, presentPaywall, settleOffer, trial]);

  const handleOfferDismiss = useCallback(() => {
    if (offer) {
      trackEvent('pro_offer_dismissed', { source: offer.source });
    }
    setOfferOpen(false);
    settleOffer(false);
  }, [offer, settleOffer]);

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

  const offerHostValue = useMemo<OfferHostState>(
    () => ({
      visible: offerOpen,
      content: offer?.content ?? null,
      trial,
      onUpgrade: () => void handleOfferUpgrade(),
      onDismiss: handleOfferDismiss,
      activeHostId,
      registerHost,
    }),
    [offerOpen, offer, trial, handleOfferUpgrade, handleOfferDismiss, activeHostId, registerHost]
  );

  return (
    <SubscriptionContext.Provider value={value}>
      <ProOfferHostContext.Provider value={offerHostValue}>
        {children}
        {activeHostId === null ? (
          <ProOfferSheet
            visible={offerOpen}
            content={offer?.content ?? null}
            trial={trial}
            onUpgrade={() => void handleOfferUpgrade()}
            onDismiss={handleOfferDismiss}
          />
        ) : null}
      </ProOfferHostContext.Provider>
    </SubscriptionContext.Provider>
  );
}

/**
 * iOS'ta `fullScreenModal` rotalari (or. /annotate) root UIViewController'dan
 * acilan RN Modal'i kapatir. Bu bilesen modal ekranin icine kondugunda
 * ProOfferSheet o ekranin icinden acilir.
 */
export function ProOfferHost() {
  const host = useContext(ProOfferHostContext);
  const [hostId] = useState(() => nextOfferHostId++);

  useEffect(() => {
    if (!host) return;
    return host.registerHost(hostId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hostId]);

  if (!host || host.activeHostId !== hostId) return null;
  return (
    <ProOfferSheet
      visible={host.visible}
      content={host.content}
      trial={host.trial}
      onUpgrade={host.onUpgrade}
      onDismiss={host.onDismiss}
    />
  );
}

export function useSubscription(): SubscriptionContextValue {
  const ctx = useContext(SubscriptionContext);
  if (!ctx) {
    throw new Error('useSubscription, SubscriptionProvider icinde kullanilmali');
  }
  return ctx;
}
