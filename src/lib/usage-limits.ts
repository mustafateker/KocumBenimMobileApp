import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Question } from './types';

const STORAGE_KEY_AI_DAILY = 'kocumbenim.usage.aiDaily';
const STORAGE_KEY_MONTHLY_QUESTIONS = 'kocumbenim.usage.monthlyQuestions';
const STORAGE_KEY_DAILY_AD_QUESTIONS = 'kocumbenim.usage.dailyAdQuestions';
const STORAGE_KEY_DUO_FREE_HOST_PREFIX = 'kocumbenim.usage.duoFreeHost.';
const STORAGE_KEY_STATS_WEEKLY_PREFIX = 'kocumbenim.usage.statsWeekly.';

/** Ucretsiz planda gunluk ucretsiz Koçum mesaj hakki (ilk 3 mesaj reklamsiz). */
export const FREE_DAILY_AI_LIMIT = 3;
/** Her 1 odullu video reklam izlendiginde acilan ek mesaj hakki (+1 prompt). */
export const REWARDED_AD_AI_BONUS = 1;
/** Ucretsiz kullanicinin gunde reklam izleyerek acabilecegi ek prompt sayisi. */
export const MAX_DAILY_AI_REWARDED_ADS = 20;

/** Pro kullanicilar icin aylik reklamsiz soru hakki. */
export const PRO_MONTHLY_QUESTION_LIMIT = 60;
/** Ucretsiz kullanicilar icin odullu reklam izleyerek gunluk soru gonderme hakki (gunde 1). */
export const FREE_DAILY_AD_QUESTION_LIMIT = 1;

function getCurrentWeekKey(): string {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = d.getDay(); // 0=Sun, 1=Mon...
  const diffToMonday = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diffToMonday);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const date = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${date}`;
}

function getTodayString(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getCurrentMonthString(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

/* -------------------------------------------------------------------------- */
/* AI KULLANIM KOTASI (Free: 3 ucretsiz + reklam basina +3, Pro: Sinirsiz)    */
/* -------------------------------------------------------------------------- */

type AiDailyUsage = {
  date: string;
  count: number;
  bonusCredits: number;
  adsWatched: number;
};

export type AiQuotaStatus = {
  remaining: number;
  used: number;
  totalAvailable: number;
  adsWatched: number;
  maxAdsPerDay: number;
  remainingAdUnlocks: number;
  canWatchAdForBonus: boolean;
};

async function loadAiDailyUsage(): Promise<AiDailyUsage> {
  const today = getTodayString();
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY_AI_DAILY);
    if (!raw) return { date: today, count: 0, bonusCredits: 0, adsWatched: 0 };
    const parsed = JSON.parse(raw) as Partial<AiDailyUsage>;
    if (parsed.date !== today) {
      return { date: today, count: 0, bonusCredits: 0, adsWatched: 0 };
    }
    return {
      date: today,
      count: typeof parsed.count === 'number' ? parsed.count : 0,
      bonusCredits: typeof parsed.bonusCredits === 'number' ? parsed.bonusCredits : 0,
      adsWatched: typeof parsed.adsWatched === 'number' ? parsed.adsWatched : 0,
    };
  } catch {
    return { date: today, count: 0, bonusCredits: 0, adsWatched: 0 };
  }
}

export async function getAiQuotaStatus(isPro: boolean): Promise<AiQuotaStatus> {
  if (isPro) {
    return {
      remaining: Infinity,
      used: 0,
      totalAvailable: Infinity,
      adsWatched: 0,
      maxAdsPerDay: MAX_DAILY_AI_REWARDED_ADS,
      remainingAdUnlocks: 0,
      canWatchAdForBonus: false,
    };
  }
  const usage = await loadAiDailyUsage();
  const totalAvailable = FREE_DAILY_AI_LIMIT + usage.bonusCredits;
  const remaining = Math.max(0, totalAvailable - usage.count);
  const remainingAdUnlocks = Math.max(0, MAX_DAILY_AI_REWARDED_ADS - usage.adsWatched);
  return {
    remaining,
    used: usage.count,
    totalAvailable,
    adsWatched: usage.adsWatched,
    maxAdsPerDay: MAX_DAILY_AI_REWARDED_ADS,
    remainingAdUnlocks,
    canWatchAdForBonus: remainingAdUnlocks > 0,
  };
}

export async function getRemainingAiQuota(isPro: boolean): Promise<number> {
  const status = await getAiQuotaStatus(isPro);
  return status.remaining;
}

export async function canUseAi(isPro: boolean): Promise<boolean> {
  if (isPro) return true;
  const remaining = await getRemainingAiQuota(false);
  return remaining > 0;
}

export async function consumeAiQuota(isPro: boolean): Promise<{ success: boolean; remaining: number }> {
  if (isPro) {
    return { success: true, remaining: Infinity };
  }
  const usage = await loadAiDailyUsage();
  const totalAvailable = FREE_DAILY_AI_LIMIT + usage.bonusCredits;
  if (usage.count >= totalAvailable) {
    return { success: false, remaining: 0 };
  }
  const updated: AiDailyUsage = {
    ...usage,
    count: usage.count + 1,
  };
  try {
    await AsyncStorage.setItem(STORAGE_KEY_AI_DAILY, JSON.stringify(updated));
  } catch {}
  return { success: true, remaining: Math.max(0, totalAvailable - updated.count) };
}

export async function grantAiBonusFromAd(): Promise<AiQuotaStatus> {
  const usage = await loadAiDailyUsage();
  if (usage.adsWatched >= MAX_DAILY_AI_REWARDED_ADS) {
    return getAiQuotaStatus(false);
  }
  const updated: AiDailyUsage = {
    ...usage,
    bonusCredits: usage.bonusCredits + REWARDED_AD_AI_BONUS,
    adsWatched: usage.adsWatched + 1,
  };
  try {
    await AsyncStorage.setItem(STORAGE_KEY_AI_DAILY, JSON.stringify(updated));
  } catch {}
  return getAiQuotaStatus(false);
}

/* -------------------------------------------------------------------------- */
/* GORSEL SORU KOTASI (Pro: 60/ay, Free: Odullu reklam ile 2/gun)             */
/* -------------------------------------------------------------------------- */

type MonthlyQuestionUsage = {
  month: string;
  count: number;
};

type DailyAdQuestionUsage = {
  date: string;
  count: number;
};

export type FreeAdQuestionStatus = {
  used: number;
  limit: number;
  remaining: number;
  canSendWithAd: boolean;
};

async function loadDailyAdQuestionUsage(): Promise<DailyAdQuestionUsage> {
  const today = getTodayString();
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY_DAILY_AD_QUESTIONS);
    if (!raw) return { date: today, count: 0 };
    const parsed: DailyAdQuestionUsage = JSON.parse(raw);
    if (parsed.date !== today) {
      return { date: today, count: 0 };
    }
    return { date: today, count: typeof parsed.count === 'number' ? parsed.count : 0 };
  } catch {
    return { date: today, count: 0 };
  }
}

export async function getFreeAdQuestionStatus(): Promise<FreeAdQuestionStatus> {
  const usage = await loadDailyAdQuestionUsage();
  const remaining = Math.max(0, FREE_DAILY_AD_QUESTION_LIMIT - usage.count);
  return {
    used: usage.count,
    limit: FREE_DAILY_AD_QUESTION_LIMIT,
    remaining,
    canSendWithAd: remaining > 0,
  };
}

export async function recordFreeAdQuestionSent(): Promise<FreeAdQuestionStatus> {
  const usage = await loadDailyAdQuestionUsage();
  const updated: DailyAdQuestionUsage = {
    date: usage.date,
    count: usage.count + 1,
  };
  try {
    await AsyncStorage.setItem(STORAGE_KEY_DAILY_AD_QUESTIONS, JSON.stringify(updated));
  } catch {}
  const remaining = Math.max(0, FREE_DAILY_AD_QUESTION_LIMIT - updated.count);
  return {
    used: updated.count,
    limit: FREE_DAILY_AD_QUESTION_LIMIT,
    remaining,
    canSendWithAd: remaining > 0,
  };
}

async function loadMonthlyQuestionUsage(): Promise<MonthlyQuestionUsage> {
  const currentMonth = getCurrentMonthString();
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY_MONTHLY_QUESTIONS);
    if (!raw) return { month: currentMonth, count: 0 };
    const parsed: MonthlyQuestionUsage = JSON.parse(raw);
    if (parsed.month !== currentMonth) {
      return { month: currentMonth, count: 0 };
    }
    return parsed;
  } catch {
    return { month: currentMonth, count: 0 };
  }
}

export async function getMonthlyQuestionUsage(isPro = false): Promise<{
  used: number;
  limit: number;
  remaining: number;
  month: string;
}> {
  const currentMonth = getCurrentMonthString();
  if (!isPro) {
    return {
      used: 0,
      limit: 0,
      remaining: 0,
      month: currentMonth,
    };
  }
  const usage = await loadMonthlyQuestionUsage();
  const remaining = Math.max(0, PRO_MONTHLY_QUESTION_LIMIT - usage.count);
  return {
    used: usage.count,
    limit: PRO_MONTHLY_QUESTION_LIMIT,
    remaining,
    month: currentMonth,
  };
}

export async function canAskQuestion(isPro: boolean): Promise<{
  allowed: boolean;
  reason?: 'free_plan' | 'monthly_quota_exceeded';
  remaining: number;
}> {
  if (!isPro) {
    return { allowed: false, reason: 'free_plan', remaining: 0 };
  }
  const usage = await loadMonthlyQuestionUsage();
  if (usage.count >= PRO_MONTHLY_QUESTION_LIMIT) {
    return { allowed: false, reason: 'monthly_quota_exceeded', remaining: 0 };
  }
  return {
    allowed: true,
    remaining: PRO_MONTHLY_QUESTION_LIMIT - usage.count,
  };
}

export async function recordQuestionSent(): Promise<number> {
  const currentMonth = getCurrentMonthString();
  const usage = await loadMonthlyQuestionUsage();
  const updated: MonthlyQuestionUsage = {
    month: currentMonth,
    count: usage.count + 1,
  };
  try {
    await AsyncStorage.setItem(STORAGE_KEY_MONTHLY_QUESTIONS, JSON.stringify(updated));
  } catch {}
  return updated.count;
}

export async function syncMonthlyQuestionsFromList(questions: Question[]): Promise<number> {
  if (!Array.isArray(questions)) return 0;
  const currentMonth = getCurrentMonthString();
  const countThisMonth = questions.filter((q) => {
    if (!q.createdAt) return false;
    return q.createdAt.startsWith(currentMonth);
  }).length;

  const usage = await loadMonthlyQuestionUsage();
  const finalCount = Math.max(usage.count, countThisMonth);
  if (finalCount !== usage.count) {
    const updated: MonthlyQuestionUsage = {
      month: currentMonth,
      count: finalCount,
    };
    try {
      await AsyncStorage.setItem(STORAGE_KEY_MONTHLY_QUESTIONS, JSON.stringify(updated));
    } catch {}
  }
  return finalCount;
}

/* -------------------------------------------------------------------------- */
/* BERABER ODAK (Free: kayit sonrasi 1 ucretsiz oda baslatma, sonra Pro)      */
/* Not: Pro'nun odasina ucretsiz kullanicilar her zaman kodla katilabilir.    */
/* -------------------------------------------------------------------------- */

export async function canHostDuoRoom(isPro: boolean, userId: number | string | null | undefined): Promise<boolean> {
  if (isPro) return true;
  if (!userId) return false;
  try {
    const used = await AsyncStorage.getItem(`${STORAGE_KEY_DUO_FREE_HOST_PREFIX}${userId}`);
    return used !== '1';
  } catch {
    return true;
  }
}

export async function markFreeDuoHostUsed(userId: number | string | null | undefined): Promise<void> {
  if (!userId) return;
  try {
    await AsyncStorage.setItem(`${STORAGE_KEY_DUO_FREE_HOST_PREFIX}${userId}`, '1');
  } catch {}
}

/* -------------------------------------------------------------------------- */
/* ANALIZ & RAPORLAR (Free: haftada 1 giris, sonrasi hard paywall; Pro: full) */
/* -------------------------------------------------------------------------- */

export async function hasUsedWeeklyStatsAccess(userId: number | string | null | undefined): Promise<boolean> {
  if (!userId) return false;
  const weekKey = getCurrentWeekKey();
  try {
    const stored = await AsyncStorage.getItem(`${STORAGE_KEY_STATS_WEEKLY_PREFIX}${userId}`);
    return stored === weekKey;
  } catch {
    return false;
  }
}

export async function consumeWeeklyStatsAccess(
  isPro: boolean,
  userId: number | string | null | undefined
): Promise<{ allowed: boolean; weekKey: string }> {
  const weekKey = getCurrentWeekKey();
  if (isPro) return { allowed: true, weekKey };
  if (!userId) return { allowed: false, weekKey };
  try {
    const key = `${STORAGE_KEY_STATS_WEEKLY_PREFIX}${userId}`;
    const stored = await AsyncStorage.getItem(key);
    if (stored === weekKey) {
      return { allowed: false, weekKey };
    }
    await AsyncStorage.setItem(key, weekKey);
    return { allowed: true, weekKey };
  } catch {
    return { allowed: true, weekKey };
  }
}
