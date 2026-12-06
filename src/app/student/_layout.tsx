import { Redirect, Tabs } from 'expo-router';
import { useEffect, useMemo } from 'react';

import { AppErrorBoundary } from '@/components/app-error-boundary';
import { PlayReviewPrompt } from '@/components/play-review-prompt';
import { RaccoonIcon } from '@/components/raccoon-icon';
import { TabBar, type TabBarState, type TabMeta } from '@/components/tab-bar';
import { clearStaleFocusPlanAlertsOnce } from '@/features/focus/plan-notifications';
import { useProfileQuestionPrompt } from '@/features/onboarding/use-profile-question-prompt';
import { useI18n } from '@/i18n';
import { HamburgerMenuProvider } from '@/lib/hamburger-menu-context';
import { useNotificationRouting } from '@/lib/push-notifications';
import { useSession, useStudent } from '@/lib/session';
import { isNoExamStudent } from '@/lib/student-mode';

function buildTabs(noExam: boolean, dict: ReturnType<typeof useI18n>['dict']): Record<string, TabMeta> {
  const coachMeta: TabMeta = {
    label: dict.tabs.coach,
    icon: 'sparkles',
    featured: true,
    customIcon: () => <RaccoonIcon size={42} />,
  };
  if (noExam) {
    return {
      index: { label: dict.tabs.home, icon: 'home' },
      'study-plan': { label: dict.tabs.plan, icon: 'calendar-number' },
      'ai-coach': coachMeta,
      stats: { label: dict.tabs.stats, icon: 'stats-chart' },
      profile: { label: dict.tabs.myProfile, icon: 'person' },
    };
  }
  return {
    index: { label: dict.tabs.home, icon: 'home' },
    'study-plan': { label: dict.tabs.plan, icon: 'calendar-number' },
    'ai-coach': coachMeta,
    questions: { label: dict.tabs.questions, icon: 'camera' },
    profile: { label: dict.tabs.profile, icon: 'person' },
  };
}

export default function StudentLayout() {
  const { user, loading } = useSession();

  if (loading) return null;
  if (!user) return <Redirect href="/login" />;
  if (user.role !== 'student') return <Redirect href="/" />;
  if (!user.onboardingCompletedAt) return <Redirect href="/onboarding" />;

  return <StudentTabs />;
}

/**
 * Oturum dogrulandiktan sonra monte olur. Bildirime dokunuldugunda yapilan
 * yonlendirme burada dinlenir — hedef ekranlar (Gorevlerim, Sorularim) ancak
 * bu agacin altinda var.
 */
function StudentTabs() {
  const student = useStudent();
  const { dict } = useI18n();
  const noExam = isNoExamStudent(student.grade);
  const tabs = useMemo(() => buildTabs(noExam, dict), [noExam, dict]);

  useNotificationRouting();
  // Kayıtta sorulmayan profil sorularını uygulama açıldıkça birer birer sorar.
  useProfileQuestionPrompt();

  // Uygulama yarıda kalmış bir odak planıyla kapatıldıysa onun bildirimleri çalmasın.
  useEffect(() => {
    clearStaleFocusPlanAlertsOnce();
  }, []);

  return (
    <HamburgerMenuProvider>
      <Tabs
        unstable_screenErrorBoundary={AppErrorBoundary}
        screenOptions={{ headerShown: false }}
        tabBar={(props) => <TabBar {...(props as unknown as TabBarState)} tabs={tabs} />}
      >
        <Tabs.Screen name="index" />
        <Tabs.Screen name="study-plan" />
        <Tabs.Screen name="ai-coach" />
        <Tabs.Screen name="questions" />
        <Tabs.Screen name="stats" />
        <Tabs.Screen name="profile" />
        <Tabs.Screen name="tasks" />
      </Tabs>
      <PlayReviewPrompt />
    </HamburgerMenuProvider>
  );
}
