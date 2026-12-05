import { isRunningInExpoGo, requireOptionalNativeModule } from 'expo';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { DetailAccent } from '@/theme/tokens';

import { registerPushToken } from './api';
import { logHandledError } from './crash-reporter';
import {
  DUO_JOINED_NOTIFICATION_TYPE,
  FOCUS_PLAN_NOTIFICATION_TYPE,
  hrefForPush,
  type PushPayload,
} from './notification-route';

/**
 * `expo-notifications` paketini import etmek bile yan etkili modullerini
 * (DevicePushTokenAutoRegistration.fx, PushTokenManager) calistirir. Gelistirme
 * modunda Metro bu modul-yukleme hatalarini try/catch'e dusmeden fatal olarak
 * raporlar, bu yuzden push'un calisamayacagi ortamlarda paketi hic yuklemiyoruz.
 * Iki ayri durum var, ikisi de ayri kontrol ister:
 *
 *  1. Expo Go: SDK 53'ten beri Android'de remote push yok. Native modul
 *     mevcut ama paket `isRunningInExpoGo()` gorunce bilerek firlatiyor
 *     (bkz. expo-notifications/build/warnOfExpoGoPushUsage.js). Ayni kontrolu
 *     burada yapiyoruz. `Constants.appOwnership` kullanimdan kalkti ve Expo Go
 *     57'de 'expo' donmuyor, ona guvenilemez.
 *  2. Native kabugu expo-notifications eklenmeden once derlenmis bir build:
 *     'ExpoPushTokenManager' modulu hic yok, paket `requireNativeModule` ile
 *     arayip bulamayinca firlatiyor. `requireOptionalNativeModule` ayni aramanin
 *     firlatmayan hali.
 */
function canRegisterPush(): boolean {
  if (isRunningInExpoGo()) return false;
  return requireOptionalNativeModule('ExpoPushTokenManager') != null;
}

/**
 * Android'de kanal, izin isteginden ve native token alinmadan once var olmali
 * (Expo SDK 57 dokumani).
 */
async function ensureAndroidChannel(
  Notifications: typeof import('expo-notifications')
): Promise<void> {
  if (Platform.OS !== 'android') return;

  await Promise.all([
    Notifications.setNotificationChannelAsync('default', {
      name: 'Genel',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: DetailAccent,
    }),
    Notifications.setNotificationChannelAsync('study_reminders', {
      name: 'Çalışma ve Odak Hatırlatıcıları',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: DetailAccent,
    }),
    Notifications.setNotificationChannelAsync('tasks_homework', {
      name: 'Ödev ve Görevler',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: DetailAccent,
    }),
    Notifications.setNotificationChannelAsync('questions_academic', {
      name: 'Soru Çözümleri',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 300, 200, 300],
      lightColor: DetailAccent,
    }),
    Notifications.setNotificationChannelAsync('lessons_live', {
      name: 'Birebir Dersler',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 350, 250, 350],
      lightColor: DetailAccent,
    }),
    Notifications.setNotificationChannelAsync('streak_motivation', {
      name: 'Gelişim ve İlerleme',
      importance: Notifications.AndroidImportance.DEFAULT,
      lightColor: DetailAccent,
    }),
  ]);
}

export async function registerForPushNotifications(): Promise<void> {
  if (!canRegisterPush()) return;

  try {
    const Notifications = await import('expo-notifications');

    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
      }),
    });

    await ensureAndroidChannel(Notifications);

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync({
        ios: {
          allowAlert: true,
          allowBadge: true,
          allowSound: true,
        },
      });
      finalStatus = status;
    }
    if (finalStatus !== 'granted') {
      logHandledError('PUSH_PERMISSION_DENIED', `Bildirim izni verilmedi (${finalStatus}).`);
      return;
    }

    const Constants = (await import('expo-constants')).default;
    const easProjectId =
      Constants.expoConfig?.extra?.eas?.projectId ?? '1f34a333-ba28-496b-9b22-cc93db101e58';

    let pushToken: string | null = null;
    if (Platform.OS === 'ios') {
      try {
        const tokenResponse = await Notifications.getExpoPushTokenAsync({
          projectId: easProjectId,
        });
        pushToken = tokenResponse.data;
      } catch (expoErr) {
        logHandledError('PUSH_EXPO_TOKEN_FAILED', expoErr);
        const tokenResponse = await Notifications.getDevicePushTokenAsync();
        if (typeof tokenResponse.data === 'string') {
          pushToken = tokenResponse.data;
        }
      }
    } else {
      try {
        const tokenResponse = await Notifications.getDevicePushTokenAsync();
        if (typeof tokenResponse.data === 'string') {
          pushToken = tokenResponse.data;
        }
      } catch {
        const tokenResponse = await Notifications.getExpoPushTokenAsync({
          projectId: easProjectId,
        });
        pushToken = tokenResponse.data;
      }
    }

    if (!pushToken || typeof pushToken !== 'string') {
      throw new Error('Cihaz tokeni beklenen string biçiminde değil.');
    }
    await registerPushToken(pushToken);
  } catch (err) {
    // Push kaydi en iyi caba niteligindedir; basarisiz olursa bildirimler
    // ekran-ici listede gorunmeye devam eder. Yine de sebebi kayit altina al.
    logHandledError('PUSH_REGISTER_FAILED', err);
  }
}

/**
 * Ayni bildirim yanitinin iki kez yonlendirmemesi icin. Uygulama kapaliyken
 * gelen bildirime dokunuldugunda `getLastNotificationResponseAsync()` acilista
 * onu dondurur; hook yeniden monte olursa ayni yanit tekrar gelir.
 */
const handledResponses = new Set<string>();

/**
 * Bildirime dokunuldugunda ilgili ekrana gider. Uygulama acikken gelen
 * dokunuslari dinler, kapaliyken acilmis olma ihtimalini de acilista bir kez
 * kontrol eder. Ogrenci yigininin icinde (oturum dogrulandiktan sonra)
 * cagrilmali ki yonlendirilen ekranlar mevcut olsun.
 */
export function useNotificationRouting(): void {
  const router = useRouter();

  useEffect(() => {
    if (!canRegisterPush()) return;

    let cancelled = false;
    let subscription: { remove: () => void } | undefined;

    const handle = (response: {
      notification: { request: { identifier: string; content: { data?: unknown } } };
    }) => {
      const data = (response.notification.request.content.data ?? {}) as PushPayload;
      // Odak planı ve "arkadaşın katıldı" bildirimi yalnızca uygulamayı öne
      // getirir; sayaç ekranının ya da açık davetin üstüne başka ekran açılmasın.
      if (data.type === FOCUS_PLAN_NOTIFICATION_TYPE || data.type === DUO_JOINED_NOTIFICATION_TYPE) return;

      const key = response.notification.request.identifier;
      if (handledResponses.has(key)) return;
      handledResponses.add(key);

      const target = hrefForPush(data);
      setTimeout(() => {
        router.push(target);
      }, 100);
    };

    (async () => {
      try {
        const Notifications = await import('expo-notifications');
        if (cancelled) return;

        subscription = Notifications.addNotificationResponseReceivedListener(handle);

        // Uygulama bildirime dokunularak acildiysa yanit burada bekliyor olur.
        const last = await Notifications.getLastNotificationResponseAsync();
        if (!cancelled && last) handle(last);
      } catch (err) {
        logHandledError('PUSH_ROUTING_FAILED', err);
      }
    })();

    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, [router]);
}
