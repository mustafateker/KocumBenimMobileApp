import { isRunningInExpoGo, requireOptionalNativeModule } from 'expo';
import { useEffect } from 'react';

import { getActiveLocale, type AppLocale } from '@/i18n';

import { logHandledError } from './crash-reporter';
import { getExamTrack, isExamYearStudent } from './mock-exams';
import { isNoExamStudent, parseFocusGoal, type CoachTone, type PeakWindow } from './student-mode';
import type { Student, Task } from './types';

const ROUTINE_POMODORO_ID = 'routine_pomodoro_daily';
const ROUTINE_STREAK_RESCUE_ID = 'routine_streak_rescue_daily';
const ROUTINE_TASK_ID = 'routine_task_daily';
const ROUTINE_MOCK_EXAM_ID = 'routine_mock_exam_weekly';
const ROUTINE_CURRICULUM_ID = 'routine_curriculum_weekly';

let lastSyncFingerprint = '';
let syncTimer: ReturnType<typeof setTimeout> | null = null;

export function canScheduleLocalNotifications(): boolean {
  if (isRunningInExpoGo()) return false;
  return (
    requireOptionalNativeModule('ExpoPushTokenManager') != null ||
    requireOptionalNativeModule('ExpoNotificationScheduler') != null
  );
}

export type RoutineSyncOptions = {
  tasks?: Task[];
  pomodoroMinutesToday?: number;
  hasIncompleteTopics?: boolean;
};

function peakHourForWindow(peak?: PeakWindow | null): { hour: number; minute: number } {
  switch (peak) {
    case 'morning':
      return { hour: 9, minute: 30 };
    case 'afternoon':
      return { hour: 15, minute: 0 };
    case 'evening':
      return { hour: 19, minute: 0 };
    case 'night':
      return { hour: 21, minute: 0 };
    default:
      return { hour: 17, minute: 30 };
  }
}

function buildPeakInviteCopy(
  locale: AppLocale,
  firstName: string,
  noExam: boolean,
  goal?: string | null
): { title: string; body: string } {
  const { purpose, customArea } = parseFocusGoal(goal);
  const focusLabel = customArea || purpose;
  if (locale === 'tr') {
    if (noExam) {
      return {
        title: 'Birlikte kısa bir odak molası?',
        body: focusLabel
          ? `${firstName}, bugünkü ${focusLabel} hedefin için 25 dk ayıralım mı? İlk adım en zoru, gerisi geliyor.`
          : `${firstName}, telefonları kenara koyup birlikte 25 dk odaklanalım mı?`,
      };
    }
    return {
      title: 'Bugün birlikte başlayalım mı?',
      body: `${firstName}, bugün henüz başlamadık — sadece 25 dakikalık bir oturum bile ritmini canlı tutar.`,
    };
  }
  const byLoc: Partial<Record<AppLocale, { title: string; body: string }>> = {
    de: {
      title: 'Lust auf eine kurze Fokuseinheit?',
      body: `${firstName}, nehmen wir uns 25 Minuten für dein heutiges Ziel? Der erste Schritt ist der schwerste.`,
    },
    fr: {
      title: 'On commence ensemble ?',
      body: `${firstName}, et si on prenait 25 minutes pour ton objectif du jour ?`,
    },
    es: {
      title: '¿Empezamos juntos hoy?',
      body: `${firstName}, ¿le dedicamos 25 minutos a tu meta de hoy? El primer paso es el más importante.`,
    },
    it: {
      title: 'Iniziamo insieme oggi?',
      body: `${firstName}, dedichiamo 25 minuti al tuo obiettivo di oggi?`,
    },
    pt: {
      title: 'Vamos começar juntos hoje?',
      body: `${firstName}, que tal dedicar 25 minutos ao seu objetivo de hoje?`,
    },
    ru: {
      title: 'Начнём вместе сегодня?',
      body: `${firstName}, уделим 25 минут твоей цели на сегодня? Первый шаг — самый важный.`,
    },
    pl: {
      title: 'Zaczniemy dziś razem?',
      body: `${firstName}, poświęcimy 25 minut na Twój dzisiejszy cel?`,
    },
    cs: {
      title: 'Začneme dnes společně?',
      body: `${firstName}, dáme si 25 minut pro tvůj dnešní cíl?`,
    },
    ja: {
      title: '今日も一緒に始めよう',
      body: `${firstName}さん、今日の目標に向けて25分だけ集中してみませんか？`,
    },
    ko: {
      title: '오늘도 함께 시작해 볼까요?',
      body: `${firstName}님, 오늘의 목표를 위해 25분만 가볍게 집중해 볼까요?`,
    },
  };
  return (
    byLoc[locale] ?? {
      title: 'Ready for a calm focus session?',
      body: focusLabel
        ? `${firstName}, shall we spend 25 minutes on ${focusLabel} today? Starting is the hardest part.`
        : `${firstName}, shall we put the phone aside and focus for 25 minutes together?`,
    }
  );
}

function buildStreakRescueCopy(
  locale: AppLocale,
  firstName: string,
  streak: number,
  tone?: CoachTone | null
): { title: string; body: string } {
  if (locale === 'tr') {
    if (tone === 'disciplined') {
      return {
        title: `${streak} günlük serini koru`,
        body: `${firstName}, bugün henüz 0 dk. ${streak} günlük serini sıfırlamadan hemen 15 dk otur.`,
      };
    }
    if (tone === 'concise') {
      return {
        title: `${streak} günlük seri`,
        body: `${firstName}, serini korumak için 15 dk yeterli. Başlayalım mı?`,
      };
    }
    return {
      title: `${streak} gündür harika gidiyorsun`,
      body: `${firstName}, bugünü boş geçmeyelim — sadece 15 dk bile serini korumaya yeter. Hazır mısın?`,
    };
  }
  const byLoc: Partial<Record<AppLocale, { title: string; body: string }>> = {
    ja: {
      title: `${streak}日連続をキープしよう`,
      body: `${firstName}さん、今日も15分だけで大丈夫。連続記録を一緒に守ろう。`,
    },
    ko: {
      title: `${streak}일 연속 기록을 지켜요`,
      body: `${firstName}님, 오늘 15분만 해도 충분해요. 함께 연속 기록을 이어가요.`,
    },
    de: {
      title: `${streak} Tage am Stück!`,
      body: `${firstName}, schon 15 Minuten reichen heute, um deine Serie zu halten. Wollen wir starten?`,
    },
    fr: {
      title: `${streak} jours de suite !`,
      body: `${firstName}, 15 minutes suffisent aujourd'hui pour garder ta série. On s'y met ?`,
    },
    es: {
      title: `¡${streak} días seguidos!`,
      body: `${firstName}, solo 15 minutos bastan hoy para mantener tu racha. ¿Empezamos?`,
    },
  };
  return (
    byLoc[locale] ?? {
      title: `${streak} days going strong`,
      body: `${firstName}, even 15 minutes today is enough to keep your streak alive. Ready to start?`,
    }
  );
}

/**
 * Kullanıcının moduna (sınav / odak), adına, koç tonuna ve diline göre
 * samimi ve spam olmayan periyodik bildirimleri senkronize eder.
 */
export async function syncRoutineReminders(
  student: Student | null | undefined,
  options?: RoutineSyncOptions
): Promise<void> {
  if (!student || !canScheduleLocalNotifications()) return;

  const locale = getActiveLocale();
  const fingerprint = [
    student.id,
    student.grade ?? '',
    student.goal ?? '',
    student.coachTone ?? '',
    student.peakWindow ?? '',
    student.streak ?? 0,
    locale,
    options?.tasks?.length ?? 0,
    options?.pomodoroMinutesToday ?? 0,
    options?.hasIncompleteTopics ? 1 : 0,
  ].join(':');
  if (fingerprint === lastSyncFingerprint) {
    return;
  }

  if (syncTimer) {
    clearTimeout(syncTimer);
  }

  return new Promise<void>((resolve) => {
    syncTimer = setTimeout(async () => {
      lastSyncFingerprint = fingerprint;
      try {
        await executeSync(student, locale, options);
      } finally {
        resolve();
      }
    }, 1500);
  });
}

async function executeSync(
  student: Student,
  locale: AppLocale,
  options?: RoutineSyncOptions
): Promise<void> {
  try {
    const Notifications = await import('expo-notifications');
    const { SchedulableTriggerInputTypes } = Notifications;

    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') return;

    const noExam = isNoExamStudent(student.grade);
    const firstName = (student.nickname || (student.name || '').split(' ')[0] || 'Dostum').trim();
    const focusedToday = (options?.pomodoroMinutesToday ?? 0) > 0;

    // 1. Kişisel Zirve Saat Daveti (bugün zaten odaklandıysa gereksiz hatırlatma yapma)
    const peak = peakHourForWindow(student.peakWindow);
    const invite = buildPeakInviteCopy(locale, firstName, noExam, student.goal);
    if (!focusedToday) {
      await Notifications.scheduleNotificationAsync({
        identifier: ROUTINE_POMODORO_ID,
        content: {
          title: invite.title,
          body: invite.body,
          data: { type: noExam ? 'study_plan_reminder' : 'pomodoro_reminder' },
          sound: true,
        },
        trigger: {
          type: SchedulableTriggerInputTypes.DAILY,
          hour: peak.hour,
          minute: peak.minute,
          channelId: 'study_reminders',
        },
      });
    } else {
      await Notifications.cancelScheduledNotificationAsync(ROUTINE_POMODORO_ID).catch(() => {});
    }

    // 2. Akşam Seri Kurtarma (20:30 — yalnızca bugün 0 dk ve aktif seri varsa)
    if (!focusedToday && (student.streak ?? 0) > 0) {
      const rescue = buildStreakRescueCopy(locale, firstName, student.streak, student.coachTone);
      await Notifications.scheduleNotificationAsync({
        identifier: ROUTINE_STREAK_RESCUE_ID,
        content: {
          title: rescue.title,
          body: rescue.body,
          data: { type: 'study_plan_reminder' },
          sound: true,
        },
        trigger: {
          type: SchedulableTriggerInputTypes.DAILY,
          hour: 20,
          minute: 30,
          channelId: 'streak_motivation',
        },
      });
    } else {
      await Notifications.cancelScheduledNotificationAsync(ROUTINE_STREAK_RESCUE_ID).catch(() => {});
    }

    // Odak modundaki kullanıcıya sınav, ödev, deneme ve müfredat bildirimleri ASLA kurulmaz.
    if (noExam) {
      await Promise.all([
        Notifications.cancelScheduledNotificationAsync(ROUTINE_TASK_ID).catch(() => {}),
        Notifications.cancelScheduledNotificationAsync(ROUTINE_MOCK_EXAM_ID).catch(() => {}),
        Notifications.cancelScheduledNotificationAsync(ROUTINE_CURRICULUM_ID).catch(() => {}),
      ]);
      return;
    }

    // 3. Sınav Modu: Günlük Ödev Hatırlatıcısı (16:30)
    const hasPendingTasks = options?.tasks ? options.tasks.some((t) => !t.completedAt) : false;
    if (hasPendingTasks) {
      await Notifications.scheduleNotificationAsync({
        identifier: ROUTINE_TASK_ID,
        content: {
          title: 'Bugünkü ödevlerin seni bekliyor',
          body: `${firstName}, bekleyen ödevlerinden birini seçip birlikte kısa bir başlangıç yapalım mı?`,
          data: { type: 'task_reminder' },
          sound: true,
        },
        trigger: {
          type: SchedulableTriggerInputTypes.DAILY,
          hour: 16,
          minute: 30,
          channelId: 'tasks_homework',
        },
      });
    } else {
      await Notifications.cancelScheduledNotificationAsync(ROUTINE_TASK_ID).catch(() => {});
    }

    // 4. Sınav Modu: Haftalık Deneme Hatırlatıcısı (Cumartesi 10:00 — yalnızca 8 / 12 / Mezun)
    const isExamStudent = isExamYearStudent(student.grade);
    if (isExamStudent) {
      const isLgs = getExamTrack(student.grade) === 'lgs';
      await Notifications.scheduleNotificationAsync({
        identifier: ROUTINE_MOCK_EXAM_ID,
        content: {
          title: isLgs ? 'Hafta sonu LGS denemesi vakti' : 'Hafta sonu YKS denemesi vakti',
          body: `${firstName}, hafta sonu denemeni çözüp netlerini kaydettiğinde birlikte değerlendirelim.`,
          data: { type: 'mock_exam_reminder' },
          sound: true,
        },
        trigger: {
          type: SchedulableTriggerInputTypes.WEEKLY,
          weekday: 7,
          hour: 10,
          minute: 0,
          channelId: 'streak_motivation',
        },
      });
    } else {
      await Notifications.cancelScheduledNotificationAsync(ROUTINE_MOCK_EXAM_ID).catch(() => {});
    }

    // 5. Sınav Modu: Konu İlerlemesi Hatırlatıcısı (Salı 18:00)
    if (options?.hasIncompleteTopics) {
      await Notifications.scheduleNotificationAsync({
        identifier: ROUTINE_CURRICULUM_ID,
        content: {
          title: 'Okulda hangi konudasın?',
          body: `${firstName}, derslerinde geldiğin son konuları işaretlersen çalışma planını tam seviyene göre kurabilirim.`,
          data: { type: 'curriculum_reminder' },
          sound: true,
        },
        trigger: {
          type: SchedulableTriggerInputTypes.WEEKLY,
          weekday: 3,
          hour: 18,
          minute: 0,
          channelId: 'streak_motivation',
        },
      });
    } else {
      await Notifications.cancelScheduledNotificationAsync(ROUTINE_CURRICULUM_ID).catch(() => {});
    }
  } catch (err) {
    logHandledError('ROUTINE_NOTIFS_SCHEDULE_FAILED', err);
  }
}

/**
 * Ana ekranda öğrenci, görevler veya konu verisi değiştikçe rutin bildirimleri senkronlar.
 */
export function useSyncRoutineReminders(
  student: Student | null | undefined,
  options?: RoutineSyncOptions
): void {
  const tasksLength = options?.tasks?.length;
  const pomodoroMinutes = options?.pomodoroMinutesToday;
  const hasIncomplete = options?.hasIncompleteTopics;

  useEffect(() => {
    if (student) {
      syncRoutineReminders(student, options);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [student, tasksLength, pomodoroMinutes, hasIncomplete]);
}
