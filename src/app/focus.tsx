import { Ionicons } from '@expo/vector-icons';
import { useKeepAwake } from 'expo-keep-awake';
import { NavigationBar } from 'expo-navigation-bar';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppDialog } from '@/components/app-dialog';
import { PressScale } from '@/components/button';
import { FocusRing } from '@/components/focus-ring';
import { Txt } from '@/components/ui';
import { DuoSuccessScreen } from '@/features/duo/duo-success';
import { PartnerCard, ReactionToast, RoomHeaderPill } from '@/features/duo/partner-card';
import { duoBonusXp } from '@/features/duo/room';
import { useFocusRoom, type FocusRoomController, type FocusRoomMode, type RoomTimerState } from '@/features/duo/use-focus-room';
import { PHASE_COLOR } from '@/features/focus/focus-pipeline';
import { PipelineSheet, pipelineSheetCollapsedHeight } from '@/features/focus/pipeline-sheet';
import {
  buildFocusPhases,
  formatPhaseDuration,
  parseFocusPlan,
  phaseTitle,
  type FocusPhase,
  type FocusPlan,
} from '@/features/focus/plan';
import { useFocusBackgroundLock, useLiveFocusPresence } from '@/features/focus/use-focus-lock';
import { useFocusPlan, type FocusPlanFinishReason, type PlanSessionInfo } from '@/features/focus/use-focus-plan';
import { syncStudyPlanReminders } from '@/features/study-plan/plan-reminders';
import { coachBrandName, fmt, useI18n } from '@/i18n';
import { getPaywallVariant, trackEvent, trackPaywallExposure } from '@/lib/analytics';
import { completeTask, logFocusSession, stopLiveFocusSession } from '@/lib/api';
import { ApiError } from '@/lib/api-client';
import { clockFormat } from '@/lib/date';
import { useErrorDialog } from '@/lib/error-dialog';
import { getLevelInfo } from '@/lib/gamification';
import { triggerPlayReviewOnHappyMoment } from '@/lib/play-review';
import { useSession, useStudent } from '@/lib/session';
import { updateStudyPlanItem, type StudyPlanItem } from '@/lib/study-plan';
import { useSubscription } from '@/lib/subscription';
import { useFocusTimer } from '@/lib/use-focus-timer';
import { Accent, Border, DetailAccent, OnColor, Palette, Radius, Space, Type, pillRadius, softOf } from '@/theme/tokens';

/**
 * Tam ekran odak modu. Calisma ve mola ayni koyu mor zemini korur; durum
 * yalnizca ikon ve halka ile anlatilir. Boylece kullanici duraklattiginda
 * bile tum ekran renk degistirip dikkat cekmez.
 *
 * Calisma suresince ekranda dikkat dagitici hicbir sey yok; durum cubugu ve
 * Android gezinme cubugu gizlenir, ekran uyumaz.
 *
 * `sessions` 1'den buyukse cok oturumlu plan acilir (or. 3 × 60 dk, aralarda
 * 10 dk mola): ustte su anki oturum, ortada sure, altta asagidan yukari
 * suruklenen oturum akisi. Calisma Planim'dan acilan plan (`planItemId`) tek
 * oturumlu olsa da bu akisla calisir; ilerlemesi plana yazilir. Ikisi de
 * gelmezse (Gorevlerim, ana sayfa) tek oturumlu eski akis aynen calisir.
 *
 * `roomId` Beraber Odak odasidir: ayni plan arkadasla ayni anda calisilir,
 * arkadasin durumu ekranda gorunur, ikisi de bitirince beraber bonusu gelir.
 */
export default function Focus() {
  const { seconds, taskId, sessions, breakSec, durations, labels, planItemId, title, roomId } = useLocalSearchParams<{
    seconds?: string;
    taskId?: string;
    sessions?: string;
    breakSec?: string;
    /** Oturumlar farkli uzunluktaysa (LGS denemesi) saniyeler: "4500,4800". */
    durations?: string;
    /** Oturum adlari: "Sozel Bolum|Sayisal Bolum". */
    labels?: string;
    /** Calisma Planim kalemi. */
    planItemId?: string;
    /** Planin basligi: "Matematik · Turev", "TYT Denemesi". */
    title?: string;
    /** Beraber Odak odasi. */
    roomId?: string;
  }>();
  const plan = useMemo(
    () => parseFocusPlan({ seconds, sessions, breakSec, durations, labels }),
    [seconds, sessions, breakSec, durations, labels]
  );
  const planItem = planItemId ? planItemId.slice(0, 64) : undefined;
  const planTitle = title?.trim().slice(0, 80) || undefined;
  const room = roomId && /^\d{1,12}$/.test(roomId) ? Number(roomId) : undefined;

  const [restartKey, setRestartKey] = useState(0);
  const handleRestart = useCallback(() => setRestartKey((k) => k + 1), []);

  if (plan.sessions > 1 || planItem || room) {
    return (
      <PlanFocus
        key={`plan-${restartKey}`}
        plan={plan}
        taskId={taskId}
        planItemId={planItem}
        title={planTitle}
        roomId={room}
        onRestart={handleRestart}
      />
    );
  }
  return <SingleFocus key={`single-${restartKey}`} seconds={seconds} taskId={taskId} onRestart={handleRestart} />;
}

/**
 * Ilk deger bu oturumla mi geliyor? Ekran acildigindaki durum yakalanir (oturum
 * kaydedilince `firstValueAt` dolar). A/B testinin test kolunda, Pro olmayan
 * ogrenciye sonuc ekraninda bir kez Pro onerisi gosterilir.
 */
function useFirstFocusProMoment(): boolean {
  const student = useStudent();
  const { isPro } = useSubscription();
  const [firstValue] = useState(() => student.firstValueAt === null);
  return firstValue && !isPro && getPaywallVariant() === 'test';
}

/** Sonuc ekranindan cikis: gereksiz gecis reklami olmadan dogrudan onceki ekrana doner. */
function useExitFocus() {
  const router = useRouter();

  return useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/student');
    }
  }, [router]);
}

function SingleFocus({
  seconds,
  taskId,
  onRestart,
}: {
  seconds?: string;
  taskId?: string;
  onRestart: () => void;
}) {
  useStudent();
  const { dict: singleDict, locale } = useI18n();
  const { refresh } = useSession();
  const { showError } = useErrorDialog();
  const firstFocusPro = useFirstFocusProMoment();

  const plannedSec = Math.max(60, Number(seconds) || 25 * 60);
  const parsedTaskId = taskId ? Number(taskId) : undefined;

  const [result, setResult] = useState<{ minutes: number; xp: number; completedTaskId?: number | null } | null>(null);
  const [discarded, setDiscarded] = useState(false);
  const [backgroundCancelled, setBackgroundCancelled] = useState(false);
  const [endDialogOpen, setEndDialogOpen] = useState(false);
  const startedRef = useRef(false);

  useKeepAwake();

  const handleExitFocus = useExitFocus();

  const handleComplete = useCallback(
    async (info: { plannedSec: number; actualSec: number; startedAt: string }) => {
      try {
        const reward = await logFocusSession({
          ...info,
          taskId: parsedTaskId,
          clearLiveFocus: true,
        });
        if (parsedTaskId) {
          await completeTask(parsedTaskId, 0, 0).catch(() => {});
        }
        setResult(reward);
        trackEvent('focus_session_completed', {
          planned_sec: info.plannedSec,
          actual_sec: info.actualSec,
          has_task: Boolean(parsedTaskId),
          minutes: reward.minutes,
        });
        if (Platform.OS !== 'web') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        }
        void triggerPlayReviewOnHappyMoment();
        await refresh();
      } catch (err) {
        // Sunucu cok kisa oturumu reddettiyse (SESSION_TOO_SHORT) beklenen bir durum;
        // diger hatalarda (ag, sunucu) XP uydurmaktansa "kaydedilmedi" ekranini goster.
        if (!(err instanceof ApiError && err.code === 'SESSION_TOO_SHORT')) {
          showError(err, { title: singleDict.errors.saveFailedTitle, code: 'FOCUS_SESSION_SAVE' });
        }
        setDiscarded(true);
      }
    },
    [parsedTaskId, refresh, showError, singleDict.errors.saveFailedTitle]
  );

  const timer = useFocusTimer({ onComplete: handleComplete });
  const isFinishedScreen = Boolean(result) || discarded || backgroundCancelled;
  const paused = timer.status === 'paused';

  const livePresence = useLiveFocusPresence({
    active: !isFinishedScreen && (timer.status === 'running' || timer.status === 'paused'),
    status: paused ? 'paused' : 'running',
    phase: 'work',
    plannedSec,
    remainingSec: timer.remainingSec,
    sessionIndex: 1,
    totalSessions: 1,
    taskId: parsedTaskId,
  });

  const handleBackgroundCancel = useCallback(() => {
    timer.stop();
    livePresence.stopNow('background_cancelled');
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    }
    setBackgroundCancelled(true);
  }, [timer, livePresence]);

  useFocusBackgroundLock({
    locked: !isFinishedScreen && timer.status === 'running',
    onBackgroundCancel: handleBackgroundCancel,
  });

  const { start } = timer;
  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    start(plannedSec);
  }, [start, plannedSec]);

  const endNow = useCallback(() => {
    timer.stop();
    livePresence.stopNow('ended');
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    }
    setDiscarded(true);
  }, [timer, livePresence]);

  const confirmEnd = useCallback(() => setEndDialogOpen(true), []);

  if (result) {
    const taskCompleted = Boolean(result.completedTaskId || taskId);
    return (
      <SuccessScreen
        minutes={result.minutes}
        xp={result.xp}
        taskCompleted={taskCompleted}
        proMoment={firstFocusPro && result.minutes >= 1}
        onDone={handleExitFocus}
      />
    );
  }

  if (backgroundCancelled) {
    return <BackgroundCancelledScreen locale={locale} onRestart={onRestart} onDone={handleExitFocus} />;
  }

  if (discarded) {
    return <DiscardedScreen onDone={handleExitFocus} />;
  }

  return (
    <View style={styles.root}>
      <StatusBar hidden />
      {Platform.OS === 'android' ? <NavigationBar hidden /> : null}

      <View style={styles.center}>
        <View style={styles.pill}>
          <Ionicons name={paused ? 'cafe-outline' : 'timer-outline'} size={14} color={Palette.text} />
          <Txt variant="tiny" color={Palette.text}>
            {paused ? singleDict.focusUi.breakLabel : singleDict.focusUi.focusLabel}
          </Txt>
        </View>

        <View style={styles.ringWrap}>
          <PulseGlow color={Palette.orange} />
          <FocusRing
            progress={timer.progress}
            color={Palette.orange}
            track="rgba(253,232,208,0.22)"
            size={280}
            strokeWidth={16}
          >
            <Txt style={styles.bigTimer}>{clockFormat(timer.remainingSec)}</Txt>
          </FocusRing>
        </View>

        {paused ? (
          <View style={styles.pausedNotice}>
            <Txt variant="bodyStrong" color={Palette.bg} center>
              {singleDict.focusUi.pausedNotice}
            </Txt>
            <SmartBreakCoach />
          </View>
        ) : (
          <View style={styles.lockHintWrap}>
            <Txt variant="small" color={Palette.bg} center>
              {singleDict.focusUi.inFocusNotice}
            </Txt>
            <FocusLockBadge locale={locale} />
          </View>
        )}

        <View style={styles.controls}>
          <PressScale onPress={confirmEnd} scaleTo={0.92}>
            <View style={styles.endButton}>
              <Ionicons name="stop" size={20} color={Palette.text} />
              <Txt variant="tiny" color={Palette.text}>
                {singleDict.checkin.finishBtn}
              </Txt>
            </View>
          </PressScale>

          <PressScale onPress={paused ? timer.resume : timer.pause} scaleTo={0.92}>
            <View style={styles.pauseButton}>
              <Ionicons name={paused ? 'play' : 'pause'} size={30} color={Palette.text} />
            </View>
          </PressScale>

          <View style={styles.endButtonSpacer} />
        </View>
      </View>

      <AppDialog
        visible={endDialogOpen}
        icon={timer.elapsedSec >= 30 ? 'checkmark-circle-outline' : 'stop-circle-outline'}
        title={timer.elapsedSec >= 30 ? singleDict.errors.saveAndEndTitle : singleDict.errors.endFocusTitle}
        message={timer.elapsedSec >= 30 ? singleDict.errors.saveAndEndMsg : singleDict.errors.endFocusShortMsg}
        cancelLabel={singleDict.checkin.continueBtn}
        confirmLabel={timer.elapsedSec >= 30 ? singleDict.errors.saveAndEndConfirm : singleDict.errors.endFocusConfirm}
        onCancel={() => setEndDialogOpen(false)}
        onConfirm={() => {
          setEndDialogOpen(false);
          if (timer.elapsedSec >= 30) {
            timer.completeEarly();
          } else {
            endNow();
          }
        }}
      />
    </View>
  );
}

type PlanSummary = {
  minutes: number;
  xp: number;
  /** Calisma plani tamamlandiginda sunucunun verdigi kucuk bonus. */
  planXp: number;
  /** Beraber Odak: son oturum kaydinda gelen beraber bonusu (arkadas once bitirdiyse). */
  duoXp: number;
  sessions: number;
  taskCompleted: boolean;
  planCompleted: boolean;
};
type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** Koyu odak zemininde ikincil metin. */
const FocusTextDim = 'rgba(248, 246, 244, 0.66)';

/**
 * Cok oturumlu odak plani. Ustte su anki oturum (ya da mola), ortada isleyen
 * sure, altta asagidan yukari suruklenen "1. Oturum → Mola → 2. Oturum" akisi.
 * Her oturum bittiginde ayri kaydedilir (XP, seri); sonuc ekrani planin
 * sonunda toplami gosterir.
 *
 * Calisma Planim'dan acildiysa (`planItemId`) odak suresi plana islenir, plan
 * sonuna kadar bitince "tamamlandi" olarak isaretlenir ve sunucuya plan
 * bonusu icin bildirilir.
 */
function PlanFocus({
  plan,
  taskId,
  planItemId,
  title,
  roomId,
  onRestart,
}: {
  plan: FocusPlan;
  taskId?: string;
  planItemId?: string;
  title?: string;
  /** Beraber Odak odasi. */
  roomId?: number;
  onRestart: () => void;
}) {
  const student = useStudent();
  const { dict, locale } = useI18n();
  const studentId = student.id;
  const { refresh } = useSession();
  const { showError } = useErrorDialog();
  const handleExitFocus = useExitFocus();
  const firstFocusPro = useFirstFocusProMoment();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();

  const phases = useMemo(() => buildFocusPhases(plan), [plan]);
  const parsedTaskId = taskId ? Number(taskId) : undefined;

  const [summary, setSummary] = useState<PlanSummary | null>(null);
  const [finishReason, setFinishReason] = useState<FocusPlanFinishReason | null>(null);
  const [discarded, setDiscarded] = useState(false);
  const [backgroundCancelled, setBackgroundCancelled] = useState(false);
  const [endDialogOpen, setEndDialogOpen] = useState(false);
  const startedRef = useRef(false);
  /** Beraber Odak islemleri; plan bitince kayit zincirinden cagrilir. */
  const duoRef = useRef<FocusRoomController | null>(null);
  /** Plan boyunca tamamlanan oturum sayisi (ag hatasinda bile son oturum tamamlanmasi kaybolmasin). */
  const completedWorkSessionsRef = useRef(0);
  const completedWorkSecRef = useRef(0);
  /** Plan boyunca sunucuya kaydedilen oturumlarin toplami. */
  const savedRef = useRef<PlanSummary>({
    minutes: 0,
    xp: 0,
    planXp: 0,
    duoXp: 0,
    sessions: 0,
    taskCompleted: false,
    planCompleted: false,
  });
  /**
   * Kayit ve plan guncellemeleri sirayla isler: arka plandan donunce birden
   * cok oturum ayni anda biterse sunucu da onlari sirayla alir (plan bonusu
   * son oturumda onceki oturumlarin suresini de sayar). Sonuc ekrani bu zincir
   * bitince acilir.
   */
  const chainRef = useRef<Promise<void>>(Promise.resolve());
  const taskLinkedRef = useRef(false);

  useKeepAwake();

  /** Calisma plani kalemini gunceller; liste degistiyse bildirimler yeniden kurulur. */
  const patchPlanItem = useCallback(
    async (patch: (item: StudyPlanItem) => Partial<StudyPlanItem>, resyncReminders: boolean) => {
      if (!planItemId) return;
      try {
        const items = await updateStudyPlanItem(studentId, planItemId, patch);
        if (items && resyncReminders) void syncStudyPlanReminders(items);
      } catch {
        // Yerel plan yazilamadiysa odak akisi bozulmasin.
      }
    },
    [planItemId, studentId]
  );

  const enqueue = useCallback((job: () => Promise<void>) => {
    chainRef.current = chainRef.current.then(job, job);
  }, []);

  const handleSessionComplete = useCallback(
    (info: PlanSessionInfo) => {
      // Gorevden acildiysa gorev yalnizca ilk kaydedilen oturumla eslesir.
      const linkedTaskId = parsedTaskId && !taskLinkedRef.current ? parsedTaskId : undefined;
      if (linkedTaskId) taskLinkedRef.current = true;
      // Son oturum suresi dolana kadar surduyse plan tamamlandi (erken bitirilen sayilmaz).
      const lastSessionDone = info.session === plan.sessions && info.actualSec >= info.plannedSec;
      const planCompleted = Boolean(planItemId) && lastSessionDone;
      // Beraber Odak: sunucu sureleri dogrularsa "tamamladi" sayar; bonus ikisi de bitince.
      const roomCompleted = Boolean(roomId) && lastSessionDone;
      completedWorkSessionsRef.current += 1;
      completedWorkSecRef.current += info.actualSec;

      enqueue(async () => {
        try {
          const reward = await logFocusSession({
            plannedSec: info.plannedSec,
            actualSec: info.actualSec,
            startedAt: info.startedAt,
            taskId: linkedTaskId,
            clearLiveFocus: lastSessionDone,
            ...(planItemId ? { planItemId, planCompleted } : {}),
            ...(roomId ? { roomId, roomCompleted } : {}),
          });
          if (linkedTaskId) {
            await completeTask(linkedTaskId, 0, 0).catch(() => {});
          }
          const prev = savedRef.current;
          savedRef.current = {
            ...prev,
            minutes: prev.minutes + reward.minutes,
            xp: prev.xp + reward.xp,
            planXp: prev.planXp + (reward.planXp ?? 0),
            duoXp: prev.duoXp + (reward.duoXp ?? 0),
            sessions: prev.sessions + 1,
            taskCompleted: prev.taskCompleted || Boolean(reward.completedTaskId || linkedTaskId),
          };
          trackEvent('focus_session_completed', {
            planned_sec: info.plannedSec,
            actual_sec: info.actualSec,
            has_task: Boolean(linkedTaskId),
            minutes: reward.minutes,
            plan_sessions: plan.sessions,
            session_index: info.session,
            has_plan_item: Boolean(planItemId),
            in_room: Boolean(roomId),
          });
        } catch (err) {
          // Plan durmaz; bu oturum kaydedilemedi diye haber verilir, siradaki oturum isler.
          if (!(err instanceof ApiError && err.code === 'SESSION_TOO_SHORT')) {
            showError(err, { title: dict.errors.saveFailedTitle, code: 'FOCUS_SESSION_SAVE' });
          }
        }
        // Planin ilerlemesi cihazda tutulur: sunucu kaydindan bagimsiz, calisilan sure ve son oturumda tamamlandi isareti.
        const minutes = Math.floor(info.actualSec / 60);
        if (minutes > 0 || lastSessionDone) {
          await patchPlanItem(
            (item) => ({
              focusMinutes: (item.focusMinutes ?? 0) + Math.max(0, minutes),
              ...(lastSessionDone ? { done: true, doneAt: new Date().toISOString() } : {}),
            }),
            lastSessionDone
          );
        }
      });
    },
    [dict.errors.saveFailedTitle, enqueue, parsedTaskId, patchPlanItem, plan.sessions, planItemId, roomId, showError]
  );

  const handlePhaseChange = useCallback((from: FocusPhase, to: FocusPhase | null) => {
    // Plan bittiyse sonuc ekrani kendi titresimini verir.
    if (Platform.OS === 'web' || !to) return;
    if (from.kind === 'work') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
    }
  }, []);

  const handleFinish = useCallback(
    async (reason: FocusPlanFinishReason) => {
      // Cok oturumlu planda son oturum dolduysa (planItemId olmasa bile) odak tamamen bitmis sayilir.
      const allSessionsCompleted = reason === 'done';
      if (Boolean(planItemId) && allSessionsCompleted) {
        // Plan sonuna kadar bitti: Calisma Planim'da tamamlandi olarak gorunur,
        // o gunun aksam hatirlatmasi da kalkar.
        enqueue(() => patchPlanItem(() => ({ done: true, doneAt: new Date().toISOString() }), true));
      }
      if (roomId) {
        // Oturum kayitlarindan sonra: yarida biraktiysa odadan ayrilir (arkadasi
        // "Ayrildi" gorur, bonus ikisine de verilmez), bitirdiyse son durumu bildirir.
        enqueue(async () => {
          if (reason === 'ended') await duoRef.current?.leave();
          else await duoRef.current?.finish();
        });
      }
      await chainRef.current;
      const effectiveSessions = Math.max(savedRef.current.sessions, allSessionsCompleted ? completedWorkSessionsRef.current : 0);
      const effectiveMinutes = Math.max(
        savedRef.current.minutes,
        allSessionsCompleted ? Math.floor(completedWorkSecRef.current / 60) : 0
      );
      const saved: PlanSummary = {
        ...savedRef.current,
        sessions: effectiveSessions,
        minutes: effectiveMinutes,
        planCompleted: allSessionsCompleted,
      };
      setFinishReason(reason);
      trackEvent('focus_plan_finished', {
        reason,
        plan_sessions: plan.sessions,
        saved_sessions: saved.sessions,
        minutes: saved.minutes,
        has_plan_item: Boolean(planItemId),
        plan_xp: saved.planXp,
        in_room: Boolean(roomId),
        duo_xp: saved.duoXp,
      });
      if (saved.sessions === 0) {
        if (Platform.OS !== 'web') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
        }
        setDiscarded(true);
        return;
      }
      setSummary(saved);
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
      if (allSessionsCompleted) {
        void triggerPlayReviewOnHappyMoment();
      }
      stopLiveFocusSession(allSessionsCompleted ? 'completed' : 'ended').catch(() => {});
      await refresh();
    },
    [enqueue, patchPlanItem, plan.sessions, planItemId, refresh, roomId]
  );

  const timer = useFocusPlan({
    phases,
    onSessionComplete: handleSessionComplete,
    onPhaseChange: handlePhaseChange,
    onFinish: handleFinish,
  });

  const isFinishedScreen = Boolean(summary) || discarded || backgroundCancelled;
  const livePhase = timer.phase.kind === 'break' ? 'break' : 'work';
  const liveStatus: 'running' | 'paused' | 'break' =
    timer.status === 'paused' ? 'paused' : livePhase === 'break' ? 'break' : 'running';

  const livePresence = useLiveFocusPresence({
    active: !isFinishedScreen && (timer.status === 'running' || timer.status === 'paused'),
    status: liveStatus,
    phase: livePhase,
    plannedSec: timer.phase.sec,
    remainingSec: timer.remainingSec,
    sessionIndex: timer.phase.session,
    totalSessions: plan.sessions,
    title,
    taskId: parsedTaskId,
    planItemId,
  });

  const handleBackgroundCancel = useCallback(() => {
    timer.cancel();
    livePresence.stopNow('background_cancelled');
    if (roomId) {
      void duoRef.current?.leave();
    }
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    }
    setBackgroundCancelled(true);
  }, [timer, livePresence, roomId]);

  useFocusBackgroundLock({
    locked: !isFinishedScreen && timer.status === 'running' && timer.phase.kind === 'work',
    onBackgroundCancel: handleBackgroundCancel,
  });

  // Arkadasin kartinda gorunen durum. Plan bitince son durum ayrica bildirilir.
  const roomTimer: RoomTimerState = {
    phase:
      timer.status === 'idle'
        ? 'waiting'
        : timer.status === 'paused'
          ? 'paused'
          : timer.phase.kind === 'break'
            ? 'break'
            : 'work',
    session: timer.phase.session,
    remainingSec: timer.remainingSec,
  };
  const roomMode: FocusRoomMode = !roomId
    ? 'off'
    : summary
      ? finishReason === 'done'
        ? 'result'
        : 'off'
      : discarded
        ? 'off'
        : 'focus';
  const duo = useFocusRoom(roomId ?? null, roomTimer, roomMode);
  useEffect(() => {
    duoRef.current = duo;
  });
  const myLevel = duo.room?.me?.level ?? getLevelInfo(student.xp).level;

  const { start } = timer;
  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    trackEvent('focus_plan_started', {
      sessions: plan.sessions,
      work_sec: plan.workSec,
      break_sec: plan.breakSec,
      has_plan_item: Boolean(planItemId),
      in_room: Boolean(roomId),
    });
    start();
    // Plan baslatildi: o gunun "aksatma" hatirlatmasi gerekmez.
    enqueue(() => patchPlanItem((item) => ({ startedAt: item.startedAt ?? new Date().toISOString() }), true));
  }, [start, plan, planItemId, roomId, enqueue, patchPlanItem]);

  if (summary && roomId) {
    return (
      <DuoSuccessScreen
        room={duo.room}
        reason={finishReason ?? 'done'}
        minutes={summary.minutes}
        xp={summary.xp + summary.planXp}
        duoXp={summary.duoXp}
        myLevel={myLevel}
        planCompleted={summary.planCompleted}
        onReact={duo.send}
        cooldown={duo.cooldown}
        lastSent={duo.lastSent}
        toast={duo.toast}
        onDone={handleExitFocus}
      />
    );
  }

  if (summary) {
    return (
      <SuccessScreen
        minutes={summary.minutes}
        xp={summary.xp}
        planXp={summary.planXp}
        sessions={summary.sessions}
        taskCompleted={summary.taskCompleted}
        planCompleted={summary.planCompleted}
        planTitle={title}
        proMoment={firstFocusPro && summary.minutes >= 1}
        onDone={handleExitFocus}
      />
    );
  }

  if (backgroundCancelled) {
    return <BackgroundCancelledScreen locale={locale} onRestart={onRestart} onDone={handleExitFocus} />;
  }

  if (discarded) {
    return <DiscardedScreen onDone={handleExitFocus} />;
  }

  const { phase, status } = timer;
  const paused = status === 'paused';
  const finished = status === 'finished';
  const isBreak = phase.kind === 'break';
  const color = PHASE_COLOR[phase.kind];
  const next = phases[timer.index + 1];
  const doneSessions = phases.slice(0, timer.index).filter((p) => p.kind === 'work').length;
  const multi = phases.length > 1;
  const inRoom = Boolean(roomId);

  // Kucuk ekranda halka kuculur, kontrollere ve oturum akisina yer kalsin.
  // Beraber Odak'ta arkadasin karti da sigsin diye bir kademe daha kucuk.
  const ringSize = inRoom
    ? Math.round(Math.min(208, Math.max(150, height * 0.23)))
    : Math.round(Math.min(260, Math.max(196, height * 0.3)));
  const clock = clockFormat(timer.remainingSec);
  const timerFont = Math.round(ringSize * (clock.length > 5 ? 0.19 : 0.25));

  const workName = !multi && !phase.title ? dict.focusUi.focusLabel : phaseTitle(phase);
  const pillLabel = `${isBreak ? dict.focusUi.breakLabel : workName} · ${formatPhaseDuration(phase.sec)}`;
  const ringCaption = isBreak
    ? dict.focusUi.breakUpper
    : multi
      ? fmt(dict.focusUi.sessionOfUpper, { cur: phase.session, total: plan.sessions })
      : dict.focusUi.focusUpper;

  const nextSessionName = next
    ? phaseTitle(next)
    : phaseTitle({ kind: 'work', session: phase.session + 1, sec: plan.workSec });
  const statusLine = finished
    ? dict.checkin.savingLabel
    : paused
      ? dict.focusUi.pausedResumeHint
      : isBreak
        ? fmt(dict.focusUi.breakTimeHint, { next: nextSessionName })
        : next
          ? fmt(dict.focusUi.nextBreakHint, { dur: formatPhaseDuration(next.sec) })
          : multi
            ? dict.focusUi.lastSessionHint
            : dict.focusUi.singleSessionHint;

  // Kapali oturum akisi sayfasi ekranin altini kaplar; kontroller onun ustunde kalir.
  const bottomSpace = multi ? pipelineSheetCollapsedHeight(insets.bottom) + Space.md : insets.bottom + Space.md;

  const workElapsed = isBreak ? 0 : timer.elapsedSec;
  const willSave = !isBreak && workElapsed >= 30;
  const endDialog: { icon: IconName; title: string; message: string; confirm: string } = willSave
    ? {
        icon: 'checkmark-circle-outline',
        title: dict.errors.saveAndEndTitle,
        message: dict.errors.saveAndEndMsg,
        confirm: dict.errors.saveAndEndConfirm,
      }
    : doneSessions > 0
      ? {
          icon: 'stop-circle-outline',
          title: dict.errors.endPlanTitle,
          message: dict.errors.endFocusShortMsg,
          confirm: dict.errors.endPlanConfirm,
        }
      : {
          icon: 'stop-circle-outline',
          title: dict.errors.endFocusTitle,
          message: dict.errors.endFocusShortMsg,
          confirm: dict.errors.endFocusConfirm,
        };
  // Beraber Odak: yarida birakmak arkadasin bonusunu da goturur; bitirmeden once soylenir.
  const roomState = duo.room;
  const duoBonusAtRisk =
    inRoom &&
    roomState !== null &&
    roomState.status === 'active' &&
    !roomState.duoBonus &&
    !roomState.partner?.left &&
    duoBonusXp(roomState.plan.totalWorkSec) > 0;
  const endMessage = duoBonusAtRisk
    ? `${endDialog.message} ${dict.focusUi.duoBonusAtRisk}`
    : endDialog.message;

  const titleEl = title ? (
    <Txt
      variant="bodyStrong"
      color={inRoom ? FocusTextDim : Palette.bg}
      center
      numberOfLines={inRoom ? 1 : 2}
      style={inRoom ? styles.roomTitle : styles.planTitle}
    >
      {title}
    </Txt>
  ) : null;

  const pillEl = (
    <View style={[styles.pill, { backgroundColor: color }]}>
      <Ionicons name={paused ? 'pause' : isBreak ? 'cafe-outline' : 'timer-outline'} size={14} color={Palette.text} />
      <Txt variant="tiny" color={Palette.text} numberOfLines={1}>
        {pillLabel}
      </Txt>
    </View>
  );

  const ringEl = (
    <View style={styles.ringWrap}>
      <PulseGlow color={color} size={ringSize} />
      <FocusRing progress={timer.progress} color={color} track="rgba(253,232,208,0.22)" size={ringSize} strokeWidth={14}>
        <Txt style={[styles.bigTimer, { color, fontSize: timerFont, lineHeight: Math.round(timerFont * 1.14) }]}>
          {clock}
        </Txt>
        <Txt variant="tiny" color={FocusTextDim} style={styles.ringCaption}>
          {ringCaption}
        </Txt>
      </FocusRing>
    </View>
  );

  const controlsEl = (
    <View style={styles.controls}>
      <PressScale onPress={() => setEndDialogOpen(true)} scaleTo={0.92} disabled={finished}>
        <View style={styles.endButton}>
          <Ionicons name="stop" size={20} color={Palette.text} />
          <Txt variant="tiny" color={Palette.text}>
            {dict.checkin.finishBtn}
          </Txt>
        </View>
      </PressScale>

      <PressScale onPress={paused ? timer.resume : timer.pause} scaleTo={0.92} disabled={finished}>
        <View style={[styles.pauseButton, { backgroundColor: color }]}>
          <Ionicons name={paused ? 'play' : 'pause'} size={30} color={Palette.text} />
        </View>
      </PressScale>

      {isBreak && !finished ? (
        <PressScale onPress={timer.skipBreak} scaleTo={0.92}>
          <View style={styles.endButton}>
            <Ionicons name="play-skip-forward" size={18} color={Palette.text} />
            <Txt variant="tiny" color={Palette.text}>
              {dict.checkin.skipBreakBtn}
            </Txt>
          </View>
        </PressScale>
      ) : (
        <View style={styles.endButtonSpacer} />
      )}
    </View>
  );

  return (
    <View style={styles.root}>
      <StatusBar hidden />
      {Platform.OS === 'android' ? <NavigationBar hidden /> : null}

      {inRoom ? (
        <View style={[styles.roomLayout, { paddingTop: insets.top + Space.sm, paddingBottom: bottomSpace }]}>
          <RoomHeaderPill myLevel={myLevel} partnerLevel={duo.room?.partner?.level ?? null} />
          <View style={styles.roomCenter}>
            {titleEl}
            {pillEl}
            {ringEl}
            {finished ? (
              <Txt variant="small" color={Palette.bg} center>
                {dict.checkin.savingLabel}
              </Txt>
            ) : null}
          </View>
          <PartnerCard room={duo.room} onReact={duo.send} cooldown={duo.cooldown} lastSent={duo.lastSent} />
          {controlsEl}
        </View>
      ) : (
        <View style={[styles.planLayout, { paddingTop: insets.top + Space.md, paddingBottom: bottomSpace }]}>
          {titleEl}
          {pillEl}
          {ringEl}
          <View style={styles.lockHintWrap}>
            <Txt variant="small" color={Palette.bg} center>
              {statusLine}
            </Txt>
            {!isBreak && !paused && !finished ? <FocusLockBadge locale={locale} /> : null}
          </View>
          {controlsEl}
        </View>
      )}

      {multi ? <PipelineSheet phases={phases} index={timer.index} paused={paused} finished={finished} /> : null}

      {inRoom ? <ReactionToast toast={duo.toast} top={insets.top + Space.sm + 48} /> : null}

      <AppDialog
        visible={endDialogOpen}
        icon={endDialog.icon}
        title={endDialog.title}
        message={endMessage}
        cancelLabel={dict.checkin.continueBtn}
        confirmLabel={endDialog.confirm}
        onCancel={() => setEndDialogOpen(false)}
        onConfirm={() => {
          setEndDialogOpen(false);
          livePresence.stopNow('ended');
          timer.end();
        }}
      />
    </View>
  );
}

/** Halkanin arkasinda cok hafif nefes alan durum geri bildirimi. */
function PulseGlow({ color, size = 280 }: { color: string; size?: number }) {
  const pulse = useSharedValue(0);

  useEffect(() => {
    pulse.value = withRepeat(withSequence(withTiming(1, { duration: 1400 }), withTiming(0, { duration: 1400 })), -1, false);
  }, [pulse]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: 0.07 + pulse.value * 0.08,
    transform: [{ scale: 1 + pulse.value * 0.035 }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.pulseGlow,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: color },
        animatedStyle,
      ]}
    />
  );
}

function SmartBreakCoach() {
  const { dict } = useI18n();
  const [tipIdx, setTipIdx] = useState(0);
  const tips = [
    { title: dict.focusUi.tip1Title, desc: dict.focusUi.tip1Desc, icon: 'eye-outline' as const },
    { title: dict.focusUi.tip2Title, desc: dict.focusUi.tip2Desc, icon: 'leaf-outline' as const },
    { title: dict.focusUi.tip3Title, desc: dict.focusUi.tip3Desc, icon: 'water-outline' as const },
  ];
  const cur = tips[tipIdx];

  return (
    <View style={styles.breakCoachWrap}>
      <View style={styles.breakCoachHeader}>
        <Ionicons name="sparkles" size={13} color={DetailAccent} />
        <Txt variant="tiny" color={DetailAccent} style={styles.breakCoachTitle}>
          {dict.focusUi.breakGuideTitle}
        </Txt>
      </View>
      <View style={styles.breakCoachCard}>
        <View style={styles.breakCoachIconBox}>
          <Ionicons name={cur.icon} size={18} color={DetailAccent} />
        </View>
        <View style={styles.breakCoachTextWrap}>
          <Txt variant="smallStrong" color={Palette.text}>
            {cur.title}
          </Txt>
          <Txt variant="tiny" color={Palette.textDim}>
            {cur.desc}
          </Txt>
        </View>
      </View>
      <View style={styles.breakDotsRow}>
        {tips.map((_, i) => (
          <Pressable key={i} onPress={() => setTipIdx(i)} hitSlop={6}>
            <View style={[styles.breakDot, i === tipIdx && styles.breakDotActive]} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function SuccessScreen({
  minutes,
  xp,
  planXp = 0,
  sessions,
  taskCompleted,
  planCompleted,
  planTitle,
  proMoment,
  onDone,
}: {
  minutes: number;
  xp: number;
  /** Ilk odak oturumu: mola onerileri yerine bir kez Pro onerisi. */
  proMoment?: boolean;
  /** Calisma plani tamamlaninca verilen bonus XP (xp'ye dahil degil). */
  planXp?: number;
  /** Cok oturumlu planda kaydedilen oturum sayisi. */
  sessions?: number;
  taskCompleted?: boolean;
  /** Calisma Planim'daki plan sonuna kadar bitti. */
  planCompleted?: boolean;
  planTitle?: string;
  onDone: () => void;
}) {
  const student = useStudent();
  const { dict } = useI18n();
  const [checkin, setCheckin] = useState<'smooth' | 'hard' | 'distracted' | null>(null);
  const firstName = (student.nickname || (student.name || '').split(' ')[0] || '').trim();

  return (
    <View style={[styles.root, styles.resultRoot]}>
      <StatusBar hidden />
      {Platform.OS === 'android' ? <NavigationBar hidden /> : null}
      <View style={styles.center}>
        <View style={[styles.starCircle, { backgroundColor: Palette.orange }]}>
          <Ionicons name="checkmark" size={44} color={Palette.green} />
        </View>
        <Txt variant="hero" center>
          {firstName
            ? dict.checkin.celebrate.replace('{name}', firstName).replace('{min}', String(minutes))
            : dict.checkin.great}
        </Txt>
        <Txt variant="body" color={Palette.textDim} center>
          {sessions && sessions > 1
            ? dict.checkin.sessionsCompleted.replace('{count}', String(sessions)).replace('{min}', String(minutes))
            : dict.checkin.sessionCompleted.replace('{min}', String(minutes))}
        </Txt>

        <View style={styles.xpChip}>
          <Txt variant="section" color={Accent}>
            +{xp + planXp} XP
          </Txt>
        </View>

        <View style={{ width: '100%', alignItems: 'center', gap: 8, marginTop: 8 }}>
          <Txt variant="tiny" color={Palette.textDim}>
            {dict.checkin.question}
          </Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
            {(
              [
                { key: 'smooth', label: dict.checkin.smooth },
                { key: 'hard', label: dict.checkin.hard },
                { key: 'distracted', label: dict.checkin.distracted },
              ] as const
            ).map((opt) => {
              const selected = checkin === opt.key;
              return (
                <PressScale
                  key={opt.key}
                  onPress={() => {
                    setCheckin(opt.key);
                    trackEvent('focus_session_checkin', { feedback: opt.key, minutes });
                  }}
                  scaleTo={0.95}
                >
                  <View
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 7,
                      borderRadius: 18,
                      borderWidth: 1,
                      borderColor: selected ? Accent : Palette.border,
                      backgroundColor: selected ? Accent + '20' : Palette.surface,
                    }}
                  >
                    <Txt variant="tiny" color={selected ? Accent : Palette.text}>
                      {opt.label}
                    </Txt>
                  </View>
                </PressScale>
              );
            })}
          </View>
        </View>

        {planCompleted ? (
          <View style={styles.completedTaskBadge}>
            <Ionicons name="calendar-number" size={18} color={Palette.green} />
            <Txt variant="smallStrong" color={Palette.green} style={styles.badgeText} numberOfLines={2}>
              {`${planTitle ? `${planTitle}: ` : ''}${dict.focusUi.planCompletedBadge}${
                planXp > 0 ? fmt(dict.focusUi.planBonusSuffix, { xp: planXp }) : ''
              }`}
            </Txt>
          </View>
        ) : null}

        {taskCompleted ? (
          <View style={styles.completedTaskBadge}>
            <Ionicons name="checkmark-done-circle" size={18} color={Palette.green} />
            <Txt variant="smallStrong" color={Palette.green}>
              {dict.focusUi.taskAutoCompleted}
            </Txt>
          </View>
        ) : null}

        {proMoment ? <FirstFocusProCard /> : <SmartBreakCoach />}

        <SolidButton label={dict.checkin.doneBtn} color={Accent} onPress={onDone} style={{ marginTop: Space.sm }} />
      </View>
    </View>
  );
}

/** Ilk odak bitince: baglama ozel, kapatilabilir Pro onerisi (paywall'u ogrenci acar). */
function FirstFocusProCard() {
  const { dict, locale } = useI18n();
  const { presentPaywall } = useSubscription();
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    trackPaywallExposure('first_focus');
    trackEvent('pro_moment_shown', { source: 'first_focus' });
  }, []);

  if (hidden) return null;

  const act = (action: 'open' | 'dismiss') => {
    trackEvent('pro_moment_action', { source: 'first_focus', action });
    setHidden(true);
    if (action === 'open') void presentPaywall('first_focus');
  };

  return (
    <View style={styles.proMomentCard}>
      <View style={styles.proMomentHead}>
        <View style={styles.proMomentIcon}>
          <Ionicons name="sparkles" size={16} color={ProMomentIconColor} />
        </View>
        <Txt size={12} weight="bold" color={Palette.textDim} letterSpacing={0.6}>
          {`${coachBrandName(locale).toLocaleUpperCase()} PRO`}
        </Txt>
      </View>
      <Txt size={16} lineHeight={22} weight="bold">
        {dict.focusUi.firstFocusDone}
      </Txt>
      <Txt size={13} lineHeight={18} weight="medium" color={Palette.textDim}>
        {dict.focusUi.firstFocusProSub}
      </Txt>
      <View style={styles.proMomentActions}>
        <PressScale onPress={() => act('open')} style={styles.proMomentAction} scaleTo={0.97}>
          <View style={[styles.proMomentBtn, styles.proMomentBtnPrimary]}>
            <Txt size={14} weight="bold" color={OnColor}>
              {dict.focusUi.unlockInsights}
            </Txt>
          </View>
        </PressScale>
        <PressScale onPress={() => act('dismiss')} style={styles.proMomentAction} scaleTo={0.97}>
          <View style={[styles.proMomentBtn, styles.proMomentBtnGhost]}>
            <Txt size={14} weight="semibold">
              {dict.onboarding.notNowBtn}
            </Txt>
          </View>
        </PressScale>
      </View>
    </View>
  );
}

function FocusLockBadge({ locale }: { locale: string }) {
  const isTr = locale === 'tr';
  return (
    <View style={styles.lockBadge}>
      <Ionicons name="lock-closed" size={12} color={Palette.orange} />
      <Txt variant="tiny" color={FocusTextDim}>
        {isTr ? 'Odak kilidi aktif · Uygulamadan çıkarsan oturum iptal edilir' : 'Focus lock active · Leaving the app cancels this session'}
      </Txt>
    </View>
  );
}

function BackgroundCancelledScreen({
  locale,
  onRestart,
  onDone,
}: {
  locale: string;
  onRestart: () => void;
  onDone: () => void;
}) {
  const isTr = locale === 'tr';
  return (
    <View style={[styles.root, styles.resultRoot]}>
      <StatusBar hidden />
      {Platform.OS === 'android' ? <NavigationBar hidden /> : null}

      <View style={styles.center}>
        <View style={[styles.starCircle, { backgroundColor: 'rgba(220, 38, 38, 0.14)' }]}>
          <Ionicons name="shield-outline" size={42} color={Palette.pink} />
        </View>
        <Txt variant="title" center>
          {isTr ? 'Odak Oturumu İptal Edildi' : 'Focus Session Cancelled'}
        </Txt>
        <Txt variant="body" color={Palette.textDim} center>
          {isTr
            ? 'Pomodoro sırasında uygulama arka plana alındığı için oturum iptal edildi ve süre/XP kaydedilmedi. Telefonu kenara bırakıp yeniden başlayabilirsin.'
            : 'Your session was cancelled because the app moved to the background during Pomodoro. No time or XP was saved.'}
        </Txt>

        <SolidButton
          label={isTr ? 'Tekrar Başla' : 'Restart Session'}
          color={Accent}
          onPress={onRestart}
          style={styles.gapTop}
        />
        <PressScale onPress={onDone} style={styles.secondaryAction}>
          <Txt variant="smallStrong" color={Palette.textDim}>
            {isTr ? 'Ana Sayfaya Dön' : 'Back to Home'}
          </Txt>
        </PressScale>
      </View>
    </View>
  );
}

function DiscardedScreen({ onDone }: { onDone: () => void }) {
  const { dict } = useI18n();
  return (
    <View style={[styles.root, styles.resultRoot]}>
      <StatusBar hidden />
      {Platform.OS === 'android' ? <NavigationBar hidden /> : null}

      <View style={styles.center}>
        <View style={[styles.starCircle, { backgroundColor: Palette.orange }]}>
          <Ionicons name="alarm" size={40} color={Palette.pink} />
        </View>
        <Txt variant="title" center>
          {dict.focusUi.discardedTitle}
        </Txt>
        <Txt variant="body" color={Palette.textDim} center>
          {dict.focusUi.discardedSub}
        </Txt>

        <SolidButton label={dict.errors.ok} color={Palette.pink} onPress={onDone} style={styles.gapTop} />
      </View>
    </View>
  );
}

/** Sonuc ekranlarindaki yuksek kontrastli birincil buton. */
function SolidButton({
  label,
  color,
  onPress,
  style,
}: {
  label: string;
  color: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <PressScale onPress={onPress} style={[styles.solidButton, style]} hapticStyle={Haptics.ImpactFeedbackStyle.Medium}>
      <View style={[styles.solidButtonInner, { backgroundColor: color }]}>
        <Txt variant="section" color={OnColor}>
          {label}
        </Txt>
      </View>
    </PressScale>
  );
}

const ProMomentIconColor = '#C8561A';

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Palette.focusBg,
  },
  lockHintWrap: {
    alignItems: 'center',
    gap: 8,
  },
  lockBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  secondaryAction: {
    paddingVertical: Space.sm,
    paddingHorizontal: Space.md,
  },
  proMomentCard: {
    alignSelf: 'stretch',
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: '#ECE6E1',
    borderRadius: 20,
    padding: 14,
    gap: 6,
  },
  proMomentHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  proMomentIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFE4CC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  proMomentActions: {
    flexDirection: 'row',
    gap: Space.sm,
    marginTop: Space.xs,
  },
  proMomentAction: {
    flex: 1,
  },
  proMomentBtn: {
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  proMomentBtnPrimary: {
    backgroundColor: Palette.focusBg,
  },
  proMomentBtnGhost: {
    backgroundColor: Palette.surface,
    borderWidth: 1.5,
    borderColor: '#E3DDD8',
  },
  resultRoot: {
    backgroundColor: Palette.bg,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Space.xl,
    gap: Space.xl,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Space.lg,
    height: 32,
    borderRadius: pillRadius(32),
    backgroundColor: Palette.orange,
  },
  ringWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseGlow: {
    position: 'absolute',
  },
  bigTimer: {
    ...Type.timer,
    fontSize: 64,
    lineHeight: 72,
    color: Palette.orange,
  },
  /**
   * Genişliği içeriğe göre daralmasın: öneri kartı %100 genişliğini buna göre
   * alır. Daralınca kart başlık genişliğine sıkışıp metni kenarlardan taşıyordu.
   */
  pausedNotice: {
    alignSelf: 'stretch',
    alignItems: 'center',
    gap: 2,
  },
  planLayout: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Space.xl,
    gap: Space.lg,
  },
  ringCaption: {
    letterSpacing: 0.8,
    marginTop: 2,
  },
  planTitle: {
    alignSelf: 'stretch',
    marginBottom: -Space.sm,
  },
  roomLayout: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Space.xl,
    gap: Space.md,
  },
  roomCenter: {
    alignSelf: 'stretch',
    alignItems: 'center',
    gap: Space.md,
  },
  roomTitle: {
    alignSelf: 'stretch',
    marginBottom: -Space.xs,
  },
  badgeText: {
    flexShrink: 1,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.xl,
  },
  pauseButton: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.orange,
  },
  endButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    backgroundColor: Palette.surface,
  },
  endButtonSpacer: {
    width: 52,
  },
  starCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.surface,
    borderWidth: Border.thin,
    borderColor: Palette.border,
  },
  xpChip: {
    paddingHorizontal: Space.xl,
    height: 46,
    borderRadius: pillRadius(46),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: softOf(Accent),
    borderWidth: Border.thin,
    borderColor: Palette.border,
  },
  completedTaskBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Space.md,
    paddingVertical: Space.xs,
    borderRadius: pillRadius(24),
    backgroundColor: softOf(Palette.green),
    borderWidth: Border.thin,
    borderColor: Palette.green,
  },
  solidButton: {
    alignSelf: 'stretch',
  },
  solidButtonInner: {
    height: 56,
    borderRadius: pillRadius(56),
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Space.xl,
  },
  gapTop: {
    marginTop: Space.md,
  },
  breakCoachWrap: {
    width: '100%',
    maxWidth: 320,
    marginTop: Space.sm,
    gap: 6,
  },
  breakCoachHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    justifyContent: 'center',
  },
  breakCoachTitle: {
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  breakCoachCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    backgroundColor: Palette.surface,
    padding: Space.md,
    borderRadius: Radius.lg,
    borderWidth: Border.thin,
    borderColor: Palette.border,
  },
  breakCoachIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Palette.surfaceHi,
    alignItems: 'center',
    justifyContent: 'center',
  },
  breakCoachTextWrap: {
    flex: 1,
    gap: 2,
  },
  breakDotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    paddingTop: 2,
  },
  breakDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  breakDotActive: {
    backgroundColor: DetailAccent,
    width: 14,
  },
});
