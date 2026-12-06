import AsyncStorage from '@react-native-async-storage/async-storage';

import { requestQuestionHint } from '@/lib/api';
import { canUseAi, consumeAiQuota } from '@/lib/usage-limits';

const DAILY_HINT_LIMIT = 10;
const STORAGE_KEY_CIRCUIT_BREAKER = 'kocumbenim.aiHint.circuitBreakerUntil';
const STORAGE_KEY_DAILY_USAGE = 'kocumbenim.aiHint.dailyUsage';

export async function checkCircuitBreaker(): Promise<{ tripped: boolean; remainingMinutes: number }> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEY_CIRCUIT_BREAKER);
  } catch {}
  return { tripped: false, remainingMinutes: 0 };
}

export async function tripCircuitBreaker(): Promise<void> {
  // Geçici tek-model 429/503 hatalarının tüm servisi 30 dakika kilitlemesini önlemek için devre dışı
}

function getTodayString(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export async function checkDailyLimit(): Promise<{ exceeded: boolean; current: number; max: number }> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY_DAILY_USAGE);
    const today = getTodayString();
    if (!raw) return { exceeded: false, current: 0, max: DAILY_HINT_LIMIT };
    const parsed = JSON.parse(raw) as { date: string; count: number };
    if (parsed.date !== today) {
      return { exceeded: false, current: 0, max: DAILY_HINT_LIMIT };
    }
    return {
      exceeded: parsed.count >= DAILY_HINT_LIMIT,
      current: parsed.count,
      max: DAILY_HINT_LIMIT,
    };
  } catch {
    return { exceeded: false, current: 0, max: DAILY_HINT_LIMIT };
  }
}

async function incrementDailyUsage(): Promise<void> {
  try {
    const today = getTodayString();
    const raw = await AsyncStorage.getItem(STORAGE_KEY_DAILY_USAGE);
    let count = 1;
    if (raw) {
      const parsed = JSON.parse(raw) as { date: string; count: number };
      if (parsed.date === today) {
        count = parsed.count + 1;
      }
    }
    await AsyncStorage.setItem(STORAGE_KEY_DAILY_USAGE, JSON.stringify({ date: today, count }));
  } catch {
    // sessizce devam
  }
}

export async function getCachedQuestionHint(questionId: number): Promise<string | null> {
  try {
    const cached = await AsyncStorage.getItem(`kocumbenim.aiHint.${questionId}`);
    if (
      cached &&
      (cached.includes('üslü ifadeler') ||
        cached.includes('denklemleştirmeyi') ||
        cached.includes('duraklatıldı') ||
        cached.includes('kota sınırına') ||
        cached.includes('kullanım hakkın doldu'))
    ) {
      await AsyncStorage.removeItem(`kocumbenim.aiHint.${questionId}`);
      return null;
    }
    return cached;
  } catch {
    return null;
  }
}

export async function clearCachedQuestionHint(questionId: number): Promise<void> {
  try {
    await AsyncStorage.removeItem(`kocumbenim.aiHint.${questionId}`);
  } catch {
    // sessizce devam
  }
}

export async function generateQuestionHint(options: {
  questionId: number;
  imageUrl?: string | null;
  note?: string;
  subject?: string;
  topic?: string;
  grade?: string;
  forceRefresh?: boolean;
  isPro?: boolean;
}): Promise<string> {
  const { questionId, note, subject = 'Ders', topic, grade = '8. Sınıf', forceRefresh = false, isPro = false } = options;

  if (!forceRefresh) {
    const cached = await getCachedQuestionHint(questionId);
    if (cached) return cached;
  } else {
    await clearCachedQuestionHint(questionId);
  }

  // Ortak günlük AI kotası kontrolü (Free: 1/gün, Pro: sınırsız)
  const canUse = await canUseAi(isPro);
  if (!canUse) {
    return 'Bugünkü yapay zeka kullanım hakkın doldu. Sınırsız soru ipuçları ve detaylı analizler için Koçum Pro\'ya geçebilirsin.';
  }

  // 1. Devre Kesici (Circuit Breaker) Kontrolü - Kota veya 429 aşılmışsa API çağrısı yapma
  const breaker = await checkCircuitBreaker();
  if (breaker.tripped) {
    return `Yapay zeka ipucu servisi yoğunluk/kota sınırı nedeniyle geçici olarak duraklatıldı. Lütfen ${breaker.remainingMinutes} dakika sonra tekrar dene.`;
  }

  // 2. Öğrenci Başına Günlük Kota Kontrolü (Spam önleme)
  const daily = await checkDailyLimit();
  if (daily.exceeded) {
    return `Bugünkü yapay zeka ipucu hakkın (${daily.max}/${daily.max}) doldu. Yarın yeni soruların için tekrar kullanabilirsin.`;
  }

  try {
    const res = await requestQuestionHint({
      questionId,
      note: note?.trim() || undefined,
      subject,
      topic: topic?.trim() || undefined,
      grade,
    });
    const clean = (res?.hint ?? '').trim();
    if (clean.length > 5) {
      // Sadece basarili gercek ipuclarinda gunluk kotayi azalt
      if (res.geminiUsed && !clean.includes('tespit edilemedi')) {
        await incrementDailyUsage();
        await consumeAiQuota(isPro);
      }
      await AsyncStorage.setItem(`kocumbenim.aiHint.${questionId}`, clean);
      return clean;
    }
  } catch {
    // Ag hatasi veya baglanti kopmasi
  }

  const fallback = 'Görselde okunabilir bir soru tespit edilemedi. Lütfen sorunun net, tam ve okunur bir fotoğrafını yükle.';
  await AsyncStorage.setItem(`kocumbenim.aiHint.${questionId}`, fallback);
  return fallback;
}
