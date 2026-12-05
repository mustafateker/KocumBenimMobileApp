import { MAX_PLAN_SESSIONS, type PhaseAlert } from '@/features/focus/plan';
import { FOCUS_PLAN_NOTIFICATION_TYPE } from '@/lib/notification-route';
import { canScheduleLocalNotifications } from '@/lib/routine-reminders';

/**
 * Çok oturumlu odak planının adım geçişi bildirimleri. Ekran kilitliyken ya da
 * telefon ters dururken de "1. oturum bitti, mola başladı" haberi sesle gelsin
 * diye her geçiş için cihazda bir yerel bildirim kurulur.
 *
 * Kimlikler sabittir (adım sırası): uygulama yeniden açıldığında eski plandan
 * kalanlar da aynı kimliklerle temizlenebilir.
 */
const ID_PREFIX = 'focus_plan_phase_';
/** En uzun planın adım sayısı: 6 oturum + 5 mola. */
const MAX_PHASES = MAX_PLAN_SESSIONS * 2 - 1;

const alertId = (index: number) => `${ID_PREFIX}${index}`;

function alertIds(fromIndex = 0): string[] {
  const ids: string[] = [];
  for (let i = Math.max(0, fromIndex); i < MAX_PHASES; i++) ids.push(alertId(i));
  return ids;
}

/**
 * Kurma ve iptal istekleri sırayla çalışır: hızlı duraklat/devam et
 * dokunuşlarında geç biten bir "kur" isteği, ondan sonra gelen "iptal"i ezmesin.
 */
let queue: Promise<void> = Promise.resolve();
function enqueue(task: () => Promise<void>): Promise<void> {
  queue = queue.then(task).catch(() => {});
  return queue;
}

/**
 * Şu anki adımdan itibaren geçiş bildirimlerini (yeniden) kurar. fromIndex'ten
 * önceki adımların bildirimlerine dokunulmaz: az önce biten adımın bildirimi
 * tam o anda çalıyor olabilir, iptal edilirse ses gelmez.
 */
export function scheduleFocusPlanAlerts(alerts: PhaseAlert[], fromIndex: number): Promise<void> {
  return enqueue(async () => {
    if (!canScheduleLocalNotifications()) return;
    const Notifications = await import('expo-notifications');
    await Promise.all(
      alertIds(fromIndex).map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => {}))
    );
    // İzin yoksa sormuyoruz; izin girişte isteniyor. Plan bildirimsiz de işler.
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') return;
    for (const alert of alerts) {
      await Notifications.scheduleNotificationAsync({
        identifier: alertId(alert.index),
        content: {
          title: alert.title,
          body: alert.body,
          data: { type: FOCUS_PLAN_NOTIFICATION_TYPE },
          sound: true,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: alert.inSec,
          channelId: 'study_reminders',
        },
      });
    }
  });
}

let staleAlertsCleared = false;

/**
 * Plan yalnızca bellekte tutulur: uygulama kapatılıp yeniden açıldıysa yarıda
 * kalmış planın bekleyen bildirimleri artık geçersizdir ("mola bitti" diye
 * çalmasın). JS ömrü boyunca bir kez, öğrenci ekranları açılınca çağrılır; o
 * sırada çalışan bir plan olamaz.
 */
export function clearStaleFocusPlanAlertsOnce(): void {
  if (staleAlertsCleared) return;
  staleAlertsCleared = true;
  void cancelFocusPlanAlerts({ dismissDelivered: true });
}

/**
 * Bekleyen geçiş bildirimlerini iptal eder. dismissDelivered ile bildirim
 * merkezinde birikmiş olanlar da kaldırılır (plan ekranından çıkarken).
 */
export function cancelFocusPlanAlerts(options?: { dismissDelivered?: boolean }): Promise<void> {
  return enqueue(async () => {
    if (!canScheduleLocalNotifications()) return;
    const Notifications = await import('expo-notifications');
    const ids = alertIds();
    await Promise.all(ids.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => {})));
    if (options?.dismissDelivered) {
      await Promise.all(ids.map((id) => Notifications.dismissNotificationAsync(id).catch(() => {})));
    }
  });
}
