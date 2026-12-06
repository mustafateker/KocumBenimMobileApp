import { usePathname, useRouter } from 'expo-router';
import { createContext, useCallback, useContext, useMemo, useState } from 'react';

import { HamburgerMenu, type HamburgerMenuItem } from '@/components/hamburger-menu';
import { useI18n } from '@/i18n';
import { getExamTrack, isExamYearStudent } from '@/lib/mock-exams';
import { isNoExamStudent } from '@/lib/student-mode';

import { useSession, useStudent } from './session';

type HamburgerMenuContextValue = { open: () => void };

const HamburgerMenuContext = createContext<HamburgerMenuContextValue | null>(null);

/**
 * Hamburger menuyu tek yerde monte eder ve her sekmeden ayni ornegi
 * tetiklemeyi saglar.
 */
export function HamburgerMenuProvider({ children }: { children: React.ReactNode }) {
  const [visible, setVisible] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const student = useStudent();
  const { dict } = useI18n();
  const { signOut } = useSession();

  const open = useCallback(() => setVisible(true), []);
  const close = useCallback(() => setVisible(false), []);

  const value = useMemo(() => ({ open }), [open]);

  const isLgs = useMemo(() => getExamTrack(student.grade) === 'lgs', [student.grade]);
  const isExamYear = useMemo(() => isExamYearStudent(student.grade), [student.grade]);
  /** Sınava hazırlanmayan kullanıcıya Derslerim ve Özel Derslerim gösterilmez. */
  const noExam = isNoExamStudent(student.grade);

  const mainItems: HamburgerMenuItem[] = useMemo(
    () => [
      ...(noExam
        ? []
        : [
            {
              icon: 'book-outline' as const,
              label: dict.menu.subjects,
              selected: pathname?.startsWith('/subjects'),
              onPress: () => router.push('/subjects'),
            },
          ]),
      {
        icon: 'calendar-number-outline',
        label: dict.menu.studyPlan,
        selected: pathname?.startsWith('/student/study-plan') || pathname?.startsWith('/study-plan'),
        onPress: () => router.push('/student/study-plan'),
      },
      ...(noExam
        ? []
        : [
            {
              icon: 'checkmark-done-outline' as const,
              label: dict.menu.tasks,
              selected: pathname?.startsWith('/student/tasks'),
              onPress: () => router.push('/student/tasks'),
            },
          ]),
      ...(isExamYear
        ? [
            {
              icon: 'ribbon-outline' as const,
              label: isLgs ? 'LGS Denemelerim' : 'YKS Denemelerim',
              selected: pathname?.startsWith('/mock-exams'),
              onPress: () => router.push('/mock-exams'),
            },
          ]
        : []),
      {
        icon: 'notifications-outline',
        label: dict.menu.notifications,
        selected: pathname?.startsWith('/notifications'),
        onPress: () => router.push('/notifications'),
      },
      {
        icon: 'stats-chart-outline',
        label: dict.menu.reports,
        selected: pathname?.startsWith('/stats') || pathname?.startsWith('/student/stats'),
        onPress: () => router.push(noExam ? '/student/stats' : '/stats'),
      },
      ...(noExam
        ? []
        : [
            {
              icon: 'calendar-outline' as const,
              label: dict.menu.lessons,
              selected: pathname?.startsWith('/lessons'),
              onPress: () => router.push('/lessons'),
            },
          ]),
      {
        icon: 'settings-outline',
        label: dict.menu.settings,
        selected: pathname?.startsWith('/settings'),
        onPress: () => router.push('/settings'),
      },
    ],
    [pathname, router, isLgs, isExamYear, noExam, dict]
  );

  const footerItems: HamburgerMenuItem[] = useMemo(
    () => [
      {
        icon: 'help-circle-outline',
        label: dict.menu.help,
        selected: pathname?.startsWith('/help'),
        onPress: () => router.push('/help'),
      },
      {
        icon: 'log-out-outline',
        label: dict.menu.logout,
        onPress: () => {
          signOut().then(() => router.replace('/login'));
        },
      },
    ],
    [pathname, router, signOut, dict]
  );

  return (
    <HamburgerMenuContext.Provider value={value}>
      {children}
      <HamburgerMenu
        visible={visible}
        onClose={close}
        title={student.nickname ?? student.name}
        subtitle={dict.menu.subtitle}
        items={mainItems}
        footerItems={footerItems}
      />
    </HamburgerMenuContext.Provider>
  );
}

export function useHamburgerMenu(): HamburgerMenuContextValue {
  const ctx = useContext(HamburgerMenuContext);
  if (!ctx) throw new Error('useHamburgerMenu, HamburgerMenuProvider icinde kullanilmali');
  return ctx;
}
