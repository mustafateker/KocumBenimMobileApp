import * as Notifications from 'expo-notifications';
import { useNavigation } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AppState, BackHandler, Platform } from 'react-native';

import { getActiveLocale } from '@/i18n';
import { trackEvent } from '@/lib/analytics';
import { heartbeatLiveFocusSession, startLiveFocusSession, stopLiveFocusSession } from '@/lib/api';

/**
 * Yanlışlıkla bildirim çubuğuna veya kenar hareketine dokunmalarda haksız iptal olmaması
 * için 5 saniyelik kısa uyarı penceresi. 5 saniye içinde uygulamaya dönülmezse Pomodoro
 * kesin olarak iptal edilir ve XP / süre kaydedilmez.
 */
const BACKGROUND_GRACE_MS = 5000;
const LIVE_HEARTBEAT_INTERVAL_MS = 45 * 1000;

function lockNotifCopy(kind: 'warning' | 'cancelled'): { title: string; body: string } {
  const isTr = getActiveLocale() === 'tr';
  if (kind === 'warning') {
    return isTr
      ? {
          title: 'Odak Kilidi Uyarısı',
          body: '5 saniye içinde uygulamaya dönmezsen Pomodoro oturumun iptal edilecek!',
        }
      : {
          title: 'Focus Lock Warning',
          body: 'Return within 5 seconds or your Pomodoro session will be cancelled!',
        };
  }
  return isTr
    ? {
        title: 'Pomodoro İptal Edildi',
        body: 'Uygulama arka plana alındığı için aktif odak oturumu iptal edildi.',
      }
    : {
        title: 'Pomodoro Cancelled',
        body: 'Your focus session was cancelled because the app was moved to the background.',
      };
}

function sendImmediateLockNotice(kind: 'warning' | 'cancelled') {
  if (Platform.OS === 'web') return;
  const copy = lockNotifCopy(kind);
  Notifications.scheduleNotificationAsync({
    content: {
      title: copy.title,
      body: copy.body,
      sound: true,
    },
    trigger: null,
  }).catch(() => {});
}

/**
 * Aktif çalışma fazında (`work` + `running`) Pomodoro odak kilidi:
 * - Android donanım geri tuşunu ve iOS swipe-back hareketini kilitler.
 * - Uygulama arka plana alınırsa anında yerel uyarı gönderir; 5 sn içinde
 *   dönülmezse `onBackgroundCancel()` çağrılarak oturum iptal edilir.
 * - Mola (`break`) fazında veya sonuç ekranında kilit devre dışıdır.
 */
export function useFocusBackgroundLock({
  locked,
  onBackgroundCancel,
}: {
  locked: boolean;
  onBackgroundCancel: () => void;
}) {
  const navigation = useNavigation();
  const lockedRef = useRef(locked);
  const cancelCbRef = useRef(onBackgroundCancel);
  const backgroundedAtRef = useRef<number | null>(null);
  const graceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelledRef = useRef(false);

  useEffect(() => {
    lockedRef.current = locked;
    if (!locked) {
      if (graceTimerRef.current) {
        clearTimeout(graceTimerRef.current);
        graceTimerRef.current = null;
      }
      backgroundedAtRef.current = null;
    }
  }, [locked]);

  useEffect(() => {
    cancelCbRef.current = onBackgroundCancel;
  }, [onBackgroundCancel]);

  // iOS swipe-back kilidi + Android donanım geri tuşu kilidi
  useEffect(() => {
    navigation.setOptions({ gestureEnabled: !locked });
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      return lockedRef.current;
    });
    return () => sub.remove();
  }, [locked, navigation]);

  useEffect(() => {
    if (Platform.OS === 'web') return;

    const triggerCancel = () => {
      if (cancelledRef.current || !lockedRef.current) return;
      cancelledRef.current = true;
      backgroundedAtRef.current = null;
      if (graceTimerRef.current) {
        clearTimeout(graceTimerRef.current);
        graceTimerRef.current = null;
      }
      trackEvent('focus_cancelled_background');
      sendImmediateLockNotice('cancelled');
      cancelCbRef.current();
    };

    const sub = AppState.addEventListener('change', (next) => {
      if (!lockedRef.current || cancelledRef.current) return;

      if (next === 'background') {
        if (backgroundedAtRef.current !== null) return;
        backgroundedAtRef.current = Date.now();
        sendImmediateLockNotice('warning');
        graceTimerRef.current = setTimeout(() => {
          triggerCancel();
        }, BACKGROUND_GRACE_MS);
        return;
      }

      if (next === 'active') {
        const leftAt = backgroundedAtRef.current;
        if (graceTimerRef.current) {
          clearTimeout(graceTimerRef.current);
          graceTimerRef.current = null;
        }
        backgroundedAtRef.current = null;
        if (leftAt !== null && Date.now() - leftAt >= BACKGROUND_GRACE_MS) {
          triggerCancel();
        }
      }
    });

    return () => {
      sub.remove();
      if (graceTimerRef.current) {
        clearTimeout(graceTimerRef.current);
        graceTimerRef.current = null;
      }
    };
  }, []);
}

/**
 * Öğrenci Pomodoro'ya başladığı anda koç panelinde canlı "Çalışıyor" durumunu açar,
 * oturum boyunca heartbeat gönderir ve bittiğinde / iptal edildiğinde anında kapatır.
 */
export function useLiveFocusPresence({
  active,
  status,
  phase,
  plannedSec,
  remainingSec,
  sessionIndex = 1,
  totalSessions = 1,
  title,
  taskId,
  planItemId,
}: {
  active: boolean;
  status: 'running' | 'paused' | 'break';
  phase: 'work' | 'break';
  plannedSec: number;
  remainingSec: number;
  sessionIndex?: number;
  totalSessions?: number;
  title?: string;
  taskId?: number;
  planItemId?: string;
}) {
  const startedRef = useRef(false);
  const latestRef = useRef({ status, phase, remainingSec, sessionIndex, totalSessions });

  useEffect(() => {
    latestRef.current = { status, phase, remainingSec, sessionIndex, totalSessions };
  }, [status, phase, remainingSec, sessionIndex, totalSessions]);

  // İlk başlangıçta hemen canlı "çalışıyor" kaydını aç
  useEffect(() => {
    if (!active || startedRef.current) return;
    startedRef.current = true;
    startLiveFocusSession({
      plannedSec: Math.max(60, plannedSec),
      phase,
      sessionIndex,
      totalSessions,
      title,
      taskId,
      planItemId,
    }).catch(() => {});
  }, [active, plannedSec, phase, sessionIndex, totalSessions, title, taskId, planItemId]);

  // Faz / durum / oturum değiştiğinde anında güncelle
  useEffect(() => {
    if (!active || !startedRef.current) return;
    heartbeatLiveFocusSession({
      status,
      phase,
      sessionIndex,
      totalSessions,
      remainingSec,
    }).catch(() => {});
    // remainingSec her saniye değiştiği için burada bilerek bağımlılığa koymuyoruz.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, status, phase, sessionIndex, totalSessions]);

  // Çalışma süresince 45 saniyede bir heartbeat at
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => {
      if (!startedRef.current) return;
      const cur = latestRef.current;
      heartbeatLiveFocusSession({
        status: cur.status,
        phase: cur.phase,
        sessionIndex: cur.sessionIndex,
        totalSessions: cur.totalSessions,
        remainingSec: cur.remainingSec,
      }).catch(() => {});
    }, LIVE_HEARTBEAT_INTERVAL_MS);
    return () => clearInterval(id);
  }, [active]);

  // Ekran kapanırken / unmount olurken canlı durumu temizle
  useEffect(() => {
    return () => {
      if (startedRef.current) {
        startedRef.current = false;
        stopLiveFocusSession('ended').catch(() => {});
      }
    };
  }, []);

  return {
    stopNow: (reason: 'completed' | 'ended' | 'background_cancelled' | 'cancelled') => {
      if (!startedRef.current) return;
      startedRef.current = false;
      stopLiveFocusSession(reason).catch(() => {});
    },
  };
}
