import { logHandledError } from '@/lib/crash-reporter';
import { STUDY_PLAN_NOTIFICATION_TYPE } from '@/lib/notification-route';
import { canScheduleLocalNotifications } from '@/lib/routine-reminders';
import { addDaysToKey, fromDateKey, planItemTitle, toDateKey, type StudyPlanItem } from '@/lib/study-plan';

/**
 * Çalışma planı hatırlatmaları (cihazda, yerel bildirim):
 *  - Sabah 08:30: "Bugünün çalışma planına göz at" — o gün planı olan her gün.
 *  - Akşam 19:00: "Bugünkü çalışma planını aksatma" — o güne kadar planlardan
 *    hiçbiri başlatılmadıysa. Öğrenci bir planı başlatınca ya da bitirince
 *    bu bildirim iptal edilir (her değişiklikte yeniden kurulur).
 *
 * Plan değiştikçe önümüzdeki 7 günün bildirimleri baştan kurulur. Metinlerde
 * emoji yok (rutin hatırlatmalarla aynı kural).
 */

const ID_PREFIX = 'study_plan_';
const DAYS_AHEAD = 7;
const MORNING = { hour: 8, minute: 30 };
const NUDGE = { hour: 19, minute: 0 };

/** Akşam hatırlatmasının samimi davet metinleri; güne göre sırayla değişir. */
const NUDGE_BODIES = [
  (count: number) =>
    `Bugün için ${count} çalışman hazır. Sadece 25 dakikalık küçük bir başlangıç bile gününü güzelleştirir, başlayalım mı?`,
  (count: number) =>
    `Planındaki ${count} çalışmadan ilkine birlikte başlayalım mı? En zor kısım masaya oturmak, gerisi geliyor.`,
  (count: number) =>
    `Bugünkü ${count} çalışman seni bekliyor. Hazır olduğunda birini seçip kısa bir odak molası açalım.`,
];

let queue: Promise<void> = Promise.resolve();

function at(dateKey: string, time: { hour: number; minute: number }): Date {
  const date = fromDateKey(dateKey);
  date.setHours(time.hour, time.minute, 0, 0);
  return date;
}

function listTitles(items: StudyPlanItem[]): string {
  const titles = items.slice(0, 2).map((item) => planItemTitle(item));
  const rest = items.length - titles.length;
  return rest > 0 ? `${titles.join(', ')} ve ${rest} çalışma daha` : titles.join(', ');
}

export type PlanReminder = { id: string; date: Date; title: string; body: string };

/** Önümüzdeki günlerin hatırlatmaları (saf hesap; test edilebilir). */
export function buildPlanReminders(items: StudyPlanItem[], now: Date = new Date()): PlanReminder[] {
  const todayKey = toDateKey(now);
  const reminders: PlanReminder[] = [];
  for (let offset = 0; offset < DAYS_AHEAD; offset++) {
    const dateKey = addDaysToKey(todayKey, offset);
    const dayItems = items.filter((item) => item.date === dateKey);
    const pending = dayItems.filter((item) => !item.done);
    if (pending.length === 0) continue;

    const morning = at(dateKey, MORNING);
    if (morning.getTime() > now.getTime()) {
      reminders.push({
        id: `${ID_PREFIX}morning_${dateKey}`,
        date: morning,
        title: 'Bugünkü planın hazır',
        body: `Bugün birlikte ${pending.length} çalışma yapıyoruz: ${listTitles(pending)}. Hazır olduğunda ilkine başlayalım.`,
      });
    }

    // Günün planlarından biri başlatıldıysa ya da bittiyse akşam hatırlatması gerekmez.
    const started = dayItems.some((item) => item.done || item.startedAt);
    const nudge = at(dateKey, NUDGE);
    if (!started && nudge.getTime() > now.getTime()) {
      const body = NUDGE_BODIES[fromDateKey(dateKey).getDate() % NUDGE_BODIES.length](pending.length);
      reminders.push({
        id: `${ID_PREFIX}nudge_${dateKey}`,
        date: nudge,
        title: 'Bugün birlikte kısa bir başlangıç yapalım mı?',
        body,
      });
    }
  }
  return reminders;
}

/**
 * Çalışma planı bildirimlerini baştan kurar. İzin yoksa sormaz (izin girişte
 * istenir); Expo Go'da ve bildirim modülü olmayan derlemede sessizce atlanır.
 */
export function syncStudyPlanReminders(items: StudyPlanItem[]): Promise<void> {
  const task = async () => {
    if (!canScheduleLocalNotifications()) return;
    try {
      const Notifications = await import('expo-notifications');
      const scheduled = await Notifications.getAllScheduledNotificationsAsync();
      await Promise.all(
        scheduled
          .filter((request) => request.identifier.startsWith(ID_PREFIX))
          .map((request) => Notifications.cancelScheduledNotificationAsync(request.identifier).catch(() => {}))
      );

      const { status } = await Notifications.getPermissionsAsync();
      if (status !== 'granted') return;

      for (const reminder of buildPlanReminders(items)) {
        await Notifications.scheduleNotificationAsync({
          identifier: reminder.id,
          content: {
            title: reminder.title,
            body: reminder.body,
            data: { type: STUDY_PLAN_NOTIFICATION_TYPE },
            sound: true,
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: reminder.date,
            channelId: 'study_reminders',
          },
        });
      }
    } catch (err) {
      logHandledError('STUDY_PLAN_REMINDERS_FAILED', err);
    }
  };
  // Hızlı art arda değişikliklerde kurma işlemleri birbirini ezmesin.
  queue = queue.then(task, task);
  return queue;
}
