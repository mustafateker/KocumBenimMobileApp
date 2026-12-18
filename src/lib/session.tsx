import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import {
  ApiError,
  clearTokens,
  getRefreshToken,
  hasAccessToken,
  loadStoredTokens,
  setTokens as persistTokens,
} from './api-client';
import {
  AppleLoginInput,
  getMe,
  login as apiLogin,
  loginWithApple as apiLoginWithApple,
  loginWithGoogle as apiLoginWithGoogle,
  logout as apiLogout,
  studentSignup,
  verifyStudentEmailCode,
} from './api';
import { identifyAnalyticsUser, resetAnalyticsUser, trackEvent } from './analytics';
import { CacheKeys, CacheTTL, clearAllAppCache, getCachedData, setCachedData } from './cache';
import { useErrorDialog } from './error-dialog';
import { registerForPushNotifications } from './push-notifications';
import { logOutRevenueCat } from './purchases-session';
import { signOutGoogleSilently } from './social-auth';
import type { Student } from './types';

export type AuthProviderType = 'email' | 'google' | 'apple' | null;
const AUTH_PROVIDER_KEY = 'kocumbenim.auth.provider';

type SessionValue = {
  user: Student | null;
  /** Kullanicinin hangi yontemle oturum actigi (Apple hesap silme iptali icin). */
  authProvider: AuthProviderType;
  /** Ilk acilista kayitli oturum okunana kadar true. */
  loading: boolean;
  /** Basarisizsa ApiError firlatir; hatayi gosterme isi cagirana aittir. */
  signIn: (email: string, password: string, remember?: boolean) => Promise<void>;
  /** Google idToken ile giris yapar veya ogrenci hesabi acar. */
  signInWithGoogle: (idToken: string) => Promise<void>;
  /** Apple kimlik bilgileri ile giris yapar veya ogrenci hesabi acar. */
  signInWithApple: (input: AppleLoginInput) => Promise<void>;
  /** Basarisizsa ApiError firlatir (CONFLICT: e-posta zaten kayitli). Dogrulama gerekiyorsa requiresEmailVerification: true doner. */
  signUp: (
    email: string,
    password: string
  ) => Promise<{ requiresEmailVerification: boolean; email: string; cooldownSeconds?: number }>;
  /** 6 haneli e-posta dogrulama kodunu onaylayip oturumu acar. */
  completeEmailVerification: (email: string, code: string, remember?: boolean) => Promise<void>;
  signOut: () => Promise<void>;
  /** XP/coin degistikten sonra ust bardaki degerleri tazelemek icin. */
  refresh: () => Promise<void>;
  /**
   * Bir mutasyon endpoint'i (ornegin /me/onboarding, /me) zaten guncel
   * Student'i donduruyorsa, ayri bir GET /me atmak yerine dogrudan bunu
   * kullan. Boylece refresh()'in sessizce yuttugu bir aglama hatasi,
   * zaten basarili olmus bir islemin sonucunu geciktirmez.
   */
  setUser: (user: Student) => void;
};

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Student | null>(null);
  const [authProvider, setAuthProvider] = useState<AuthProviderType>(null);
  const [loading, setLoading] = useState(true);
  const { clearDialog } = useErrorDialog();

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const [, storedProvider, cachedUser] = await Promise.all([
          loadStoredTokens(),
          AsyncStorage.getItem(AUTH_PROVIDER_KEY).catch(() => null),
          getCachedData<Student>(CacheKeys.USER_PROFILE, true),
        ]);

        if (!hasAccessToken()) {
          if (!cancelled) setLoading(false);
          return;
        }

        // 1. Önbellekte kayıtlı öğrenci varsa beklemeden anında yükle (0ms açılış)
        if (cachedUser && cachedUser.role === 'student' && !cancelled) {
          setUser(cachedUser);
          if (storedProvider === 'email' || storedProvider === 'google' || storedProvider === 'apple') {
            setAuthProvider(storedProvider);
          }
          setLoading(false);
        }

        // 2. Arka planda sunucudan taze profil bilgisini al (Stale-While-Revalidate)
        try {
          const me = await getMe();
          if (me.role !== 'student') {
            await clearTokens();
            await clearAllAppCache();
            if (!cancelled) {
              setUser(null);
              setAuthProvider(null);
            }
            return;
          }
          if (!cancelled) {
            setUser(me);
            void setCachedData(CacheKeys.USER_PROFILE, me, CacheTTL.HOUR_24);
            if (storedProvider === 'email' || storedProvider === 'google' || storedProvider === 'apple') {
              setAuthProvider(storedProvider);
            }
          }
        } catch (netErr: any) {
          if (netErr?.status === 401) {
            await clearTokens();
            await clearAllAppCache();
            if (!cancelled) {
              setUser(null);
              setAuthProvider(null);
            }
          }
        }
      } catch {
        await clearTokens();
        await clearAllAppCache();
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    // Push iznini ilk kurulum ortasinda degil, kurulum bittikten veya deger goruldukten sonra iste.
    if (user && user.onboardingCompletedAt) registerForPushNotifications();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, Boolean(user?.onboardingCompletedAt)]);

  useEffect(() => {
    if (user) {
      identifyAnalyticsUser(user, { authProvider });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, user?.grade, user?.onboardingCompletedAt, user?.teacherId, authProvider]);

  const signIn = useCallback(async (email: string, password: string, remember = true) => {
    const cleanEmail = email.trim().toLowerCase();
    const { user: signedInUser, tokens } = await apiLogin(cleanEmail, password, remember);

    if (signedInUser.role !== 'student') {
      await clearTokens();
      throw new ApiError(
        403,
        'FORBIDDEN_ROLE',
        'Bu mobil uygulama yalnızca öğrenci hesapları içindir. Koç / Öğretmen hesabınızla web yönetim panelinden giriş yapabilirsiniz.'
      );
    }

    await persistTokens(tokens, remember);
    await AsyncStorage.setItem(AUTH_PROVIDER_KEY, 'email').catch(() => {});
    await setCachedData(CacheKeys.USER_PROFILE, signedInUser, CacheTTL.HOUR_24);
    setAuthProvider('email');
    setUser(signedInUser);
    identifyAnalyticsUser(signedInUser, { authProvider: 'email' });
    trackEvent('auth_signed_in', { provider: 'email' });
  }, []);

  const signInWithGoogle = useCallback(async (idToken: string) => {
    const { user: signedInUser, tokens } = await apiLoginWithGoogle(idToken);
    if (signedInUser.role !== 'student') {
      await clearTokens();
      throw new ApiError(
        403,
        'FORBIDDEN_ROLE',
        'Bu mobil uygulama yalnızca öğrenci hesapları içindir.'
      );
    }
    await persistTokens(tokens, true);
    await AsyncStorage.setItem(AUTH_PROVIDER_KEY, 'google').catch(() => {});
    await setCachedData(CacheKeys.USER_PROFILE, signedInUser, CacheTTL.HOUR_24);
    setAuthProvider('google');
    setUser(signedInUser);
    identifyAnalyticsUser(signedInUser, { authProvider: 'google' });
    trackEvent('auth_signed_in', { provider: 'google' });
  }, []);

  const signInWithApple = useCallback(async (input: AppleLoginInput) => {
    const { user: signedInUser, tokens } = await apiLoginWithApple(input);
    if (signedInUser.role !== 'student') {
      await clearTokens();
      throw new ApiError(
        403,
        'FORBIDDEN_ROLE',
        'Bu mobil uygulama yalnızca öğrenci hesapları içindir.'
      );
    }
    await persistTokens(tokens, true);
    await AsyncStorage.setItem(AUTH_PROVIDER_KEY, 'apple').catch(() => {});
    await setCachedData(CacheKeys.USER_PROFILE, signedInUser, CacheTTL.HOUR_24);
    setAuthProvider('apple');
    setUser(signedInUser);
    identifyAnalyticsUser(signedInUser, { authProvider: 'apple' });
    trackEvent('auth_signed_in', { provider: 'apple' });
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    const cleanEmail = email.trim().toLowerCase();
    const res = await studentSignup(cleanEmail, password);
    if ('requiresEmailVerification' in res && res.requiresEmailVerification) {
      return {
        requiresEmailVerification: true,
        email: res.email || cleanEmail,
        cooldownSeconds: res.emailVerification?.cooldownSeconds ?? 60,
      };
    }
    const { user: newUser, tokens } = res as { user: Student; tokens: { accessToken: string; refreshToken: string | null } };
    await persistTokens(tokens, true);
    await AsyncStorage.setItem(AUTH_PROVIDER_KEY, 'email').catch(() => {});
    await setCachedData(CacheKeys.USER_PROFILE, newUser, CacheTTL.HOUR_24);
    setAuthProvider('email');
    setUser(newUser);
    identifyAnalyticsUser(newUser, { authProvider: 'email' });
    trackEvent('auth_signed_up', { provider: 'email' });
    return { requiresEmailVerification: false, email: newUser.email };
  }, []);

  const completeEmailVerification = useCallback(async (email: string, code: string, remember = true) => {
    const cleanEmail = email.trim().toLowerCase();
    const { user: verifiedUser, tokens } = await verifyStudentEmailCode(cleanEmail, code.trim(), remember);
    await persistTokens(tokens, remember);
    await AsyncStorage.setItem(AUTH_PROVIDER_KEY, 'email').catch(() => {});
    await setCachedData(CacheKeys.USER_PROFILE, verifiedUser, CacheTTL.HOUR_24);
    setAuthProvider('email');
    setUser(verifiedUser);
    identifyAnalyticsUser(verifiedUser, { authProvider: 'email' });
    trackEvent('email_verification_completed', { provider: 'email' });
    trackEvent('auth_signed_in', { provider: 'email', verified: true });
  }, []);

  const signOut = useCallback(async () => {
    const refreshToken = getRefreshToken();
    trackEvent('auth_signed_out');
    resetAnalyticsUser();
    clearDialog();
    await Promise.all([
      clearTokens(),
      clearAllAppCache(),
      AsyncStorage.removeItem(AUTH_PROVIDER_KEY).catch(() => {}),
      signOutGoogleSilently(),
      logOutRevenueCat(),
    ]);
    setUser(null);
    setAuthProvider(null);
    clearDialog();
    if (refreshToken) {
      apiLogout(refreshToken).catch(() => {
        // Cikis her halukarda yerelde tamamlanir; sunucu tarafi en iyi cabayla iptal edilir.
      });
    }
  }, [clearDialog]);

  const refresh = useCallback(async () => {
    if (!hasAccessToken()) return;
    try {
      const fresh = await getMe();
      if (!hasAccessToken()) return;
      setUser(fresh);
      void setCachedData(CacheKeys.USER_PROFILE, fresh, CacheTTL.HOUR_24);
    } catch {
      // Gecici bir aglama hatasi ekrani bozmasin — mevcut deger korunur.
    }
  }, []);

  const handleSetUser = useCallback((updated: Student) => {
    setUser(updated);
    void setCachedData(CacheKeys.USER_PROFILE, updated, CacheTTL.HOUR_24);
  }, []);

  const value = useMemo(
    () => ({
      user,
      authProvider,
      loading,
      signIn,
      signInWithGoogle,
      signInWithApple,
      signUp,
      completeEmailVerification,
      signOut,
      refresh,
      setUser: handleSetUser,
    }),
    [
      user,
      authProvider,
      loading,
      signIn,
      signInWithGoogle,
      signInWithApple,
      signUp,
      completeEmailVerification,
      signOut,
      refresh,
      handleSetUser,
    ]
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession, SessionProvider icinde kullanilmali');
  return ctx;
}

const FALLBACK_STUDENT: Student = {
  id: 0,
  role: 'student',
  email: '',
  name: 'Öğrenci',
  surname: null,
  nickname: null,
  grade: '8. Sınıf',
  parentEmail: null,
  teacherId: null,
  goal: null,
  career: null,
  targetHighSchool: null,
  targetUniversity: null,
  targetDepartment: null,
  dailyHours: null,
  disciplineMeaning: [],
  commitmentDuration: null,
  motivationSources: [],
  curriculumProgress: {},
  onboardingCompletedAt: null,
  xp: 0,
  streak: 0,
  lastActiveDate: null,
  lastStreakDate: null,
  createdAt: '',
  updatedAt: '',
};

/**
 * Ogrenci ekranlari icin kisayol. Cikis yapilirken veya hesap silinirken
 * stack ekrani (/settings, /onboarding vb.) unmount olana kadar gecen
 * gecis karesinde `user` null oldugunda render hatasi firlatmamasi icin
 * guvenli bos yedegi dondurur.
 */
export function useStudent(): Student {
  const { user } = useSession();
  if (user && user.role === 'student') {
    return user;
  }
  return FALLBACK_STUDENT;
}
