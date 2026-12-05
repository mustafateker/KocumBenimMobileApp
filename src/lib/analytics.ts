import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { PostHog } from 'posthog-react-native';
import { Platform } from 'react-native';

import type { Student } from './types';

const DEFAULT_POSTHOG_HOST = 'https://eu.i.posthog.com';

type AnalyticsProperties = Record<string, string | number | boolean | null>;

let client: PostHog | null = null;
let initialized = false;
let lastIdentifiedUserId: string | null = null;
let flagsReloadedForUserId: string | null = null;

function getPostHogConfig(): { apiKey: string; host: string } {
  const apiKey = (process.env.EXPO_PUBLIC_POSTHOG_API_KEY ?? '').trim();
  const host = (process.env.EXPO_PUBLIC_POSTHOG_HOST ?? DEFAULT_POSTHOG_HOST).trim() || DEFAULT_POSTHOG_HOST;
  return { apiKey, host };
}

/**
 * Apple App Store Review & KVKK uyumlu, saf JS PostHog istemcisi:
 * - Yeni native modul / CocoaPods / IDFA / ATT izni gerektirmez.
 * - Session Replay ve dokunma (touch) autocapture kapali tutulur.
 * - Kisisel veri (ad, e-posta, veli e-postasi) gonderilmez; yalnizca
 *   opak kullanici ID'si ve urun/kullanim ozellikleri kullanilir.
 */
export function getAnalyticsClient(): PostHog | null {
  if (initialized) return client;
  initialized = true;

  if (Platform.OS === 'web') {
    return null;
  }

  const { apiKey, host } = getPostHogConfig();
  if (!apiKey) {
    return null;
  }

  try {
    const appVersion = Constants.expoConfig?.version ?? '1.1.0';
    const appBuild =
      Platform.OS === 'ios'
        ? Constants.expoConfig?.ios?.buildNumber ?? '1'
        : String(Constants.expoConfig?.android?.versionCode ?? '1');

    client = new PostHog(apiKey, {
      host,
      persistence: 'file',
      customStorage: {
        getItem: (key) => AsyncStorage.getItem(key),
        setItem: (key, value) => AsyncStorage.setItem(key, value),
      },
      customAppProperties: (props) => ({
        ...props,
        $app_version: props.$app_version ?? appVersion,
        $app_build: props.$app_build ?? appBuild,
        $app_name: 'Kocum Benim',
      }),
      enableSessionReplay: false,
      captureAppLifecycleEvents: true,
      preloadFeatureFlags: false,
      sendFeatureFlagEvent: false,
      flushAt: 10,
      flushInterval: 15000,
    });
  } catch {
    client = null;
  }

  return client;
}

export function trackScreen(screenName: string, properties?: AnalyticsProperties): void {
  const cleanName = screenName.trim();
  if (!cleanName) return;

  try {
    const ph = getAnalyticsClient();
    if (!ph) return;
    ph.screen(cleanName, properties);
  } catch {
    // Analitik hatalari asla uygulama akisini bozmamali.
  }
}

export function trackEvent(eventName: string, properties?: AnalyticsProperties): void {
  const cleanName = eventName.trim();
  if (!cleanName) return;

  try {
    const ph = getAnalyticsClient();
    if (!ph) return;
    ph.capture(cleanName, properties);
  } catch {
    // Analitik hatalari asla uygulama akisini bozmamali.
  }
}

/**
 * Kullaniciyi yalnizca dahili ID ile eslestirir (MongoDB `users.id` ile uyumlu).
 * E-posta, ad, soyad veya veli e-postasi gibi kisisel veriler gonderilmez.
 */
export function identifyAnalyticsUser(user: Student, extra?: { authProvider?: string | null; isPro?: boolean }): void {
  try {
    const ph = getAnalyticsClient();
    if (!ph) return;

    const distinctId = String(user.id);
    const traits: AnalyticsProperties = {
      role: user.role,
      grade: user.grade ?? null,
      onboarding_completed: Boolean(user.onboardingCompletedAt),
      has_coach: user.teacherId !== null && user.teacherId !== undefined,
    };

    if (extra?.authProvider) {
      traits.auth_provider = extra.authProvider;
    }
    if (typeof extra?.isPro === 'boolean') {
      traits.is_pro = extra.isPro;
    }

    if (lastIdentifiedUserId !== distinctId) {
      lastIdentifiedUserId = distinctId;
    }

    ph.identify(distinctId, { $set: traits });

    // Bayraklar acilista yuklenmiyor (preloadFeatureFlags: false); A/B testleri icin
    // her acilista kullanici basina bir kez tazele.
    if (flagsReloadedForUserId !== distinctId) {
      flagsReloadedForUserId = distinctId;
      ph.reloadFeatureFlagsAsync().catch(() => {});
    }
  } catch {
    // Analitik hatalari asla uygulama akisini bozmamali.
  }
}

export function setAnalyticsSubscriptionStatus(userId: string, isPro: boolean): void {
  try {
    const ph = getAnalyticsClient();
    if (!ph || !userId) return;
    ph.identify(userId, { $set: { is_pro: isPro } });
  } catch {
    // Analitik hatalari asla uygulama akisini bozmamali.
  }
}

export function resetAnalyticsUser(): void {
  try {
    lastIdentifiedUserId = null;
    flagsReloadedForUserId = null;
    paywallExposureSent = false;
    const ph = getAnalyticsClient();
    if (!ph) return;
    ph.reset();
  } catch {
    // Analitik hatalari asla uygulama akisini bozmamali.
  }
}

/* -------------------------------------------------------------------------- */
/* Paywall A/B testi                                                          */
/* -------------------------------------------------------------------------- */

const PAYWALL_FLAG = 'paywall-value-first';

/**
 * control: eski akis (hak bitince dogrudan magaza paywall'i).
 * test: once baglama ozel fayda sayfasi, ilk degerden once otomatik paywall yok.
 */
export type PaywallVariant = 'control' | 'test';

let paywallExposureSent = false;

/** Bayrak yuklenmediyse ya da PostHog kapaliysa yeni akis (test) kullanilir. */
export function getPaywallVariant(): PaywallVariant {
  try {
    return getAnalyticsClient()?.getFeatureFlag(PAYWALL_FLAG) === 'control' ? 'control' : 'test';
  } catch {
    return 'test';
  }
}

/**
 * Deney maruziyeti: kullanici bir paywall anina ilk geldiginde bir kez gonderilir.
 * `sendFeatureFlagEvent` kapali oldugu icin PostHog bunu kendisi yollamaz; bayrak
 * gercekten yuklenmediyse kullanici deneyde sayilmaz.
 */
export function trackPaywallExposure(source: string): void {
  if (paywallExposureSent) return;
  try {
    const ph = getAnalyticsClient();
    const value = ph?.getFeatureFlag(PAYWALL_FLAG);
    if (!ph || (value !== 'control' && value !== 'test')) return;
    paywallExposureSent = true;
    ph.capture('$feature_flag_called', {
      $feature_flag: PAYWALL_FLAG,
      $feature_flag_response: value,
      source,
    });
  } catch {
    // Analitik hatalari asla uygulama akisini bozmamali.
  }
}
