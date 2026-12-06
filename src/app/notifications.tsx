import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PressScale } from '@/components/button';
import { Screen, ScreenHeader } from '@/components/screen';
import { Card, EmptyState, IconBubble, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { getNotifications, markNotificationRead } from '@/lib/api';
import { logHandledError } from '@/lib/crash-reporter';
import { relativeTime } from '@/lib/date';
import { useErrorDialog } from '@/lib/error-dialog';
import { useNotificationCenter } from '@/lib/notification-center';
import { hrefForNotification } from '@/lib/notification-route';
import { useStudent } from '@/lib/session';
import type { AppNotification, NotificationType } from '@/lib/types';
import { isYksStudent } from '@/lib/yks-curriculum';
import { Accent, DetailAccent, Palette, Space } from '@/theme/tokens';

const TYPE_META: Record<NotificationType | string, { icon: React.ComponentProps<typeof Ionicons>['name']; color: string }> = {
  task_assigned: { icon: 'clipboard', color: DetailAccent },
  ai_task_assigned: { icon: 'clipboard', color: DetailAccent },
  question_answered: { icon: 'chatbubble-ellipses', color: DetailAccent },
  streak_reminder: { icon: 'flame', color: DetailAccent },
  announcement: { icon: 'megaphone', color: DetailAccent },
  lesson_scheduled: { icon: 'calendar', color: DetailAccent },
  lesson_updated: { icon: 'calendar', color: DetailAccent },
  lesson_cancelled: { icon: 'calendar-outline', color: Palette.pink },
  pomodoro_reminder: { icon: 'timer-outline', color: DetailAccent },
  task_reminder: { icon: 'checkbox-outline', color: DetailAccent },
  mock_exam_reminder: { icon: 'trophy-outline', color: Palette.green },
  curriculum_reminder: { icon: 'book-outline', color: Palette.blue },
};

const DEFAULT_META: { icon: React.ComponentProps<typeof Ionicons>['name']; color: string } = {
  icon: 'notifications',
  color: DetailAccent,
};

export default function Notifications() {
  const student = useStudent();
  const { dict } = useI18n();
  const { showError } = useErrorDialog();
  const router = useRouter();
  const {
    markOneRead,
    refresh,
    curriculumReminderNeeded,
    curriculumReminderRead,
    markCurriculumReminderRead,
  } = useNotificationCenter();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const isYks = isYksStudent(student.grade);

  const openCurriculum = useCallback(() => {
    markCurriculumReminderRead();
    router.push(isYks ? { pathname: '/subjects', params: { tab: 'school' } } : '/subjects');
  }, [isYks, markCurriculumReminderRead, router]);

  useFocusEffect(
    useCallback(() => {
      getNotifications()
        .then((res) => {
          setNotifications(res.data);
          // Baslikta duran rozeti sunucudaki gercekle esitle.
          refresh();
        })
        .catch((err) => showError(err, { title: 'Bildirimler yüklenemedi', code: 'NOTIFICATIONS_LOAD' }));
    }, [refresh, showError])
  );

  /**
   * Bildirime dokunuldugunda okundu isaretlenir ve ilgili ekrana gidilir —
   * push bildirimine dokunmakla ayni hedef (bkz. notification-route).
   */
  const open = useCallback(
    (notification: AppNotification) => {
      if (!notification.read) {
        setNotifications((prev) =>
          prev.map((n) => (n.id === notification.id ? { ...n, read: true } : n))
        );
        markOneRead();
        markNotificationRead(notification.id).catch((err) => {
          // Sunucuya yazilamadiysa bir sonraki acilista tekrar "okunmadi" gorunur.
          logHandledError('NOTIFICATION_READ', err);
        });
      }

      const target = hrefForNotification(notification);
      if (target !== '/notifications') {
        router.push(target);
      }
    },
    [markOneRead, router]
  );

  return (
    <Screen tint={Accent}>
      <ScreenHeader
        title={dict.notifications.title}
        subtitle={dict.notifications.subtitle}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/student'))}
      />

      {notifications.length === 0 && !curriculumReminderNeeded ? (
        <EmptyState
          icon="notifications-outline"
          title={dict.notifications.emptyTitle}
          subtitle={dict.notifications.emptyDesc}
          color={DetailAccent}
        />
      ) : (
        <View style={styles.list}>
          {curriculumReminderNeeded ? (
            <PressScale onPress={openCurriculum}>
              <Card
                style={styles.row}
                accent={curriculumReminderRead ? undefined : TYPE_META.curriculum_reminder.color}
              >
                <IconBubble
                  name={TYPE_META.curriculum_reminder.icon}
                  color={TYPE_META.curriculum_reminder.color}
                  size={40}
                />
                <View style={styles.flex}>
                  <Txt variant="bodyStrong" numberOfLines={2}>
                    Konu İlerlemeni Tamamla
                  </Txt>
                  <Txt variant="small" color={Palette.textDim}>
                    Koçunun sana daha doğru ödev atayabilmesi için lütfen zorunlu derslerden en az 2. konuya kadar işaretle.
                  </Txt>
                  <Txt variant="tiny" color={Accent}>
                    Konuları İşaretle →
                  </Txt>
                </View>
                <Ionicons name="chevron-forward" size={18} color={Palette.textFaint} />
              </Card>
            </PressScale>
          ) : null}
          {notifications.map((n) => {
            const meta = (n.type && TYPE_META[n.type]) || DEFAULT_META;
            const accentColor = n.read ? undefined : (meta.color ?? DetailAccent);
            return (
              <PressScale key={n.id} onPress={() => open(n)}>
                <Card style={styles.row} accent={accentColor}>
                  <IconBubble name={meta.icon ?? 'notifications'} color={meta.color ?? DetailAccent} size={40} />
                  <View style={styles.flex}>
                    <Txt variant="bodyStrong" numberOfLines={2}>
                      {n.title}
                    </Txt>
                    <Txt variant="small" color={Palette.textDim} numberOfLines={2}>
                      {n.body}
                    </Txt>
                    <Txt variant="tiny" color={Palette.textFaint}>
                      {relativeTime(n.createdAt)}
                    </Txt>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={Palette.textFaint} />
                </Card>
              </PressScale>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: {
    gap: Space.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
  },
});
