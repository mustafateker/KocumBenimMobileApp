import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';

import { getCurriculumProgress, getNotifications } from './api';
import { hasIncompleteCurriculumTopics, loadExtraCompletedTopics } from './maarif-curriculum';
import { useSession } from './session';
import { isNoExamStudent } from './student-mode';
import { isMezunStudent } from './yks-curriculum';

/**
 * Basliktaki zil ikonunun okunmamis sayaci. Tek yerde tutuluyor ki her sekme
 * ayni degeri gostersin, ekran degistirmek yeni bir istek acmasin ve
 * Bildirimler ekraninda bir kayit okundugunda rozet hemen guncellensin.
 */
type NotificationCenterValue = {
  unread: number;
  /** Zorunlu derslerde eksik konu ilerlemesi varsa Bildirimler listesinde hatirlatma gosterilir. */
  curriculumReminderNeeded: boolean;
  curriculumReminderRead: boolean;
  markCurriculumReminderRead: () => void;
  /** Sunucudan tazeler — ekran odaklandiginda ve uygulama one geldiginde. */
  refresh: () => void;
  /** Bir bildirim okundu isaretlendiginde sayaci beklemeden dusurur. */
  markOneRead: () => void;
};

const NotificationCenterContext = createContext<NotificationCenterValue | null>(null);

export function NotificationCenterProvider({ children }: { children: React.ReactNode }) {
  const { user } = useSession();
  const userId = user?.id ?? null;
  const student = user?.role === 'student' ? user : null;
  const eligibleForCurriculum = Boolean(student && !isMezunStudent(student.grade) && !isNoExamStudent(student.grade));
  const [serverUnread, setServerUnread] = useState(0);
  const [curriculumReminderNeeded, setCurriculumReminderNeeded] = useState(false);
  const [curriculumReadForUser, setCurriculumReadForUser] = useState<number | null>(null);

  const curriculumReminderRead = userId !== null && curriculumReadForUser === userId;

  const refresh = useCallback(() => {
    if (userId === null) return;
    getNotifications()
      .then((res) => setServerUnread(res.data.filter((n) => !n.read).length))
      .catch(() => {
        // Ag hatasi rozeti bozmasin; onceki sayi kalir.
      });

    if (student && eligibleForCurriculum) {
      Promise.all([getCurriculumProgress(student), loadExtraCompletedTopics(student.id)])
        .then(([prog, extra]) => {
          setCurriculumReminderNeeded(hasIncompleteCurriculumTopics(student.grade, prog, extra));
        })
        .catch(() => {
          // Ag hatasinda onceki durum korunur.
        });
    }
  }, [eligibleForCurriculum, student, userId]);

  const markOneRead = useCallback(() => setServerUnread((n) => Math.max(0, n - 1)), []);
  const markCurriculumReminderRead = useCallback(() => {
    if (userId !== null) setCurriculumReadForUser(userId);
  }, [userId]);

  useEffect(() => {
    refresh();

    // Bildirim uygulama arka plandayken gelmis olabilir: one dondugunde tazele.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => subscription.remove();
  }, [refresh]);

  // Cikis yapildiginda sayac sifirlanir: state'i efekt icinde sifirlamak
  // yerine turetiyoruz, boylece oturum degisimi fazladan render tetiklemez.
  const value = useMemo(() => {
    const hasCurriculum = userId !== null && eligibleForCurriculum && curriculumReminderNeeded;
    const curriculumUnread = hasCurriculum && !curriculumReminderRead ? 1 : 0;
    return {
      unread: userId === null ? 0 : serverUnread + curriculumUnread,
      curriculumReminderNeeded: hasCurriculum,
      curriculumReminderRead,
      markCurriculumReminderRead,
      refresh,
      markOneRead,
    };
  }, [
    userId,
    eligibleForCurriculum,
    serverUnread,
    curriculumReminderNeeded,
    curriculumReminderRead,
    markCurriculumReminderRead,
    refresh,
    markOneRead,
  ]);

  return (
    <NotificationCenterContext.Provider value={value}>
      {children}
    </NotificationCenterContext.Provider>
  );
}

export function useNotificationCenter(): NotificationCenterValue {
  const ctx = useContext(NotificationCenterContext);
  if (!ctx) throw new Error('useNotificationCenter, NotificationCenterProvider icinde kullanilmali');
  return ctx;
}
