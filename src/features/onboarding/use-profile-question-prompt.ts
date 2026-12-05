import { usePathname, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import {
  loadProfileQuestionContext,
  pickAutoQuestion,
  recordAutoQuestionShown,
} from '@/features/onboarding/profile-questions';
import { trackEvent } from '@/lib/analytics';
import { useSession } from '@/lib/session';

/** Kayıttan hemen sonra soru yağmuru olmasın: ilk soru bir sonraki açılışta gelir. */
const FRESH_ONBOARDING_MS = 10 * 60 * 1000;
/** Bu kadar arka planda kalıp dönen uygulama "yeniden açılmış" sayılır. */
const REOPEN_AFTER_BACKGROUND_MS = 30 * 60 * 1000;
/** Açılış ekranı ve ana sayfa otursun diye soru biraz bekleyip açılır. */
const PROMPT_DELAY_MS = 1500;

/**
 * Uygulama her açıldığında (soğuk açılış ya da 30 dk sonra öne gelme) cevaplanmamış
 * profil sorularından birini İlk Kurulum tasarımıyla açar. Günlük sınır ve
 * "Şimdi değil" kuralları profile-questions.ts içinde. Öğrenci sekmelerinde monte edilir.
 */
export function useProfileQuestionPrompt() {
  const { user } = useSession();
  const router = useRouter();
  const pathname = usePathname();

  const userRef = useRef(user);
  const pathnameRef = useRef(pathname);
  const busyRef = useRef(false);
  const backgroundAtRef = useRef<number | null>(null);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  const tryPrompt = useCallback(async () => {
    const student = userRef.current;
    if (busyRef.current || !student || student.role !== 'student' || !student.onboardingCompletedAt) return;
    const completedAt = Date.parse(student.onboardingCompletedAt);
    if (Number.isFinite(completedAt) && Date.now() - completedAt < FRESH_ONBOARDING_MS) return;
    // Odak sayacı, kamera gibi tam ekran akışların üstüne açılmasın; yalnızca sekmelerde.
    if (!pathnameRef.current.startsWith('/student')) return;

    busyRef.current = true;
    try {
      const ctx = await loadProfileQuestionContext(student);
      const step = pickAutoQuestion(ctx);
      if (!step || AppState.currentState !== 'active' || !pathnameRef.current.startsWith('/student')) return;
      await recordAutoQuestionShown(student.id);
      trackEvent('profile_question_shown', { step, mode: 'auto' });
      router.push({ pathname: '/profile-question', params: { step, mode: 'auto' } });
    } catch {
      // Soru açılamazsa uygulama akışı etkilenmesin; bir sonraki açılışta yeniden denenir.
    } finally {
      busyRef.current = false;
    }
  }, [router]);

  // Soğuk açılış: öğrenci sekmeleri ilk kez monte olduğunda (bir kez).
  const coldStartHandledRef = useRef(false);
  useEffect(() => {
    if (coldStartHandledRef.current) return;
    const timer = setTimeout(() => {
      coldStartHandledRef.current = true;
      void tryPrompt();
    }, PROMPT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [tryPrompt]);

  // Uzun süre arka planda kalıp öne gelme.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'background') {
        backgroundAtRef.current = Date.now();
        return;
      }
      if (next !== 'active') return;
      const since = backgroundAtRef.current;
      backgroundAtRef.current = null;
      if (since !== null && Date.now() - since >= REOPEN_AFTER_BACKGROUND_MS) {
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => void tryPrompt(), PROMPT_DELAY_MS);
      }
    });
    return () => {
      sub.remove();
      if (timer) clearTimeout(timer);
    };
  }, [tryPrompt]);
}
