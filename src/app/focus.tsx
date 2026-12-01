import { Ionicons } from '@expo/vector-icons';
import { useKeepAwake } from 'expo-keep-awake';
import { NavigationBar } from 'expo-navigation-bar';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { AppDialog } from '@/components/app-dialog';
import { PressScale } from '@/components/button';
import { FocusRing } from '@/components/focus-ring';
import { Txt } from '@/components/ui';
import { trackEvent } from '@/lib/analytics';
import { completeTask, logFocusSession } from '@/lib/api';
import { ApiError } from '@/lib/api-client';
import { clockFormat } from '@/lib/date';
import { useErrorDialog } from '@/lib/error-dialog';
import { useSession, useStudent } from '@/lib/session';
import { useSubscription } from '@/lib/subscription';
import { showInterstitialIfEligible } from '@/lib/ads';
import { useFocusTimer } from '@/lib/use-focus-timer';
import { Accent, Border, DetailAccent, OnColor, Palette, Radius, Space, Type, pillRadius, softOf } from '@/theme/tokens';

/**
 * Tam ekran odak modu. Calisma ve mola ayni koyu mor zemini korur; durum
 * yalnizca ikon ve halka ile anlatilir. Boylece kullanici duraklattiginda
 * bile tum ekran renk degistirip dikkat cekmez.
 *
 * Calisma suresince ekranda dikkat dagitici hicbir sey yok; durum cubugu ve
 * Android gezinme cubugu gizlenir, ekran uyumaz.
 */
export default function Focus() {
  const router = useRouter();
  useStudent();
  const { refresh } = useSession();
  const { isPro } = useSubscription();
  const { showError } = useErrorDialog();

  const { seconds, taskId } = useLocalSearchParams<{ seconds?: string; taskId?: string }>();
  const plannedSec = Math.max(60, Number(seconds) || 25 * 60);

  const [result, setResult] = useState<{ minutes: number; xp: number; completedTaskId?: number | null } | null>(null);
  const [discarded, setDiscarded] = useState(false);
  const [endDialogOpen, setEndDialogOpen] = useState(false);
  const startedRef = useRef(false);

  useKeepAwake();

  const handleExitWithAd = useCallback(async () => {
    try {
      await showInterstitialIfEligible('pomodoro_exit', isPro);
    } catch {}
    setTimeout(() => {
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/student');
      }
    }, 150);
  }, [isPro, router]);

  const handleComplete = useCallback(
    async (info: { plannedSec: number; actualSec: number; startedAt: string }) => {
      try {
        const parsedTaskId = taskId ? Number(taskId) : undefined;
        const reward = await logFocusSession({
          ...info,
          taskId: parsedTaskId,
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
        await refresh();
      } catch (err) {
        // Sunucu cok kisa oturumu reddettiyse (SESSION_TOO_SHORT) beklenen bir durum;
        // diger hatalarda (ag, sunucu) XP uydurmaktansa "kaydedilmedi" ekranini goster.
        if (!(err instanceof ApiError && err.code === 'SESSION_TOO_SHORT')) {
          showError(err, { title: 'Oturum kaydedilemedi', code: 'FOCUS_SESSION_SAVE' });
        }
        setDiscarded(true);
      }
    },
    [taskId, refresh, showError]
  );

  const timer = useFocusTimer({ onComplete: handleComplete });

  const { start } = timer;
  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    showInterstitialIfEligible('pomodoro_start', isPro).catch(() => {});
    start(plannedSec);
  }, [start, plannedSec, isPro]);

  const endNow = useCallback(() => {
    timer.stop();
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    }
    setDiscarded(true);
  }, [timer]);

  const confirmEnd = useCallback(() => setEndDialogOpen(true), []);

  if (result) {
    const taskCompleted = Boolean(result.completedTaskId || taskId);
    return (
      <SuccessScreen
        minutes={result.minutes}
        xp={result.xp}
        taskCompleted={taskCompleted}
        onDone={handleExitWithAd}
      />
    );
  }

  if (discarded) {
    return <DiscardedScreen onDone={handleExitWithAd} />;
  }

  const paused = timer.status === 'paused';

  return (
    <View style={styles.root}>
      <StatusBar hidden />
      {Platform.OS === 'android' ? <NavigationBar hidden /> : null}

      <View style={styles.center}>
        <View style={styles.pill}>
          <Ionicons name={paused ? 'cafe-outline' : 'timer-outline'} size={14} color={Palette.text} />
          <Txt variant="tiny" color={Palette.text}>
            {paused ? 'Mola' : 'Pomodoro'}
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
              Odak süreniz duraklatıldı
            </Txt>
            <SmartBreakCoach />
          </View>
        ) : (
          <Txt variant="small" color={Palette.bg} center>
            Odak modundasın. Bildirimler devre dışı.
          </Txt>
        )}

        <View style={styles.controls}>
          <PressScale onPress={confirmEnd} scaleTo={0.92}>
            <View style={styles.endButton}>
              <Ionicons name="stop" size={20} color={Palette.text} />
              <Txt variant="tiny" color={Palette.text}>
                Bitir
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
        title={timer.elapsedSec >= 30 ? 'Odak oturumunu kaydet ve bitir' : 'Odak süreni bitirmek istiyor musun?'}
        message={
          timer.elapsedSec >= 30
            ? `Şu ana kadar ${Math.floor(timer.elapsedSec / 60) > 0 ? `${Math.floor(timer.elapsedSec / 60)} dakika ` : ''}${timer.elapsedSec % 60} saniye odaklandın. Oturumu kaydedip XP kazanmak istiyor musun?`
            : '30 saniyeden kısa odak seansları kaydedilmez ve XP kazandırmaz. Çıkmak istiyor musun?'
        }
        cancelLabel="Devam Et"
        confirmLabel={timer.elapsedSec >= 30 ? 'Kaydet ve Bitir' : 'Odağı Bitir'}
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

/** Halkanin arkasinda cok hafif nefes alan durum geri bildirimi. */
function PulseGlow({ color }: { color: string }) {
  const pulse = useSharedValue(0);

  useEffect(() => {
    pulse.value = withRepeat(withSequence(withTiming(1, { duration: 1400 }), withTiming(0, { duration: 1400 })), -1, false);
  }, [pulse]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: 0.07 + pulse.value * 0.08,
    transform: [{ scale: 1 + pulse.value * 0.035 }],
  }));

  return <Animated.View pointerEvents="none" style={[styles.pulseGlow, { backgroundColor: color }, animatedStyle]} />;
}

const BREAK_TIPS = [
  {
    title: '20-20-20 Göz Egzersizi',
    desc: '20 saniye boyunca ekrandan uzaklaş, en az 6 metre (20 feet) uzaktaki bir noktaya bak. Göz kasların gevşesin.',
    icon: 'eye-outline' as const,
  },
  {
    title: '4-4-4 Derin Nefes',
    desc: '4 saniye nefes al, 4 saniye tut, 4 saniyede yavaşça ver. Zihnini sıradaki odak oturumuna hazırla.',
    icon: 'leaf-outline' as const,
  },
  {
    title: 'Hafif Esneme & Su',
    desc: 'Oturduğun yerden kalk, omuzlarını geriye doğru çevir ve bir bardak taze su iç.',
    icon: 'water-outline' as const,
  },
];

function SmartBreakCoach() {
  const [tipIdx, setTipIdx] = useState(0);
  const cur = BREAK_TIPS[tipIdx];

  return (
    <View style={styles.breakCoachWrap}>
      <View style={styles.breakCoachHeader}>
        <Ionicons name="sparkles" size={13} color={DetailAccent} />
        <Txt variant="tiny" color={DetailAccent} style={styles.breakCoachTitle}>
          {"KOÇUM'UN AKILLI MOLA REHBERİ"}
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
        {BREAK_TIPS.map((_, i) => (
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
  taskCompleted,
  onDone,
}: {
  minutes: number;
  xp: number;
  taskCompleted?: boolean;
  onDone: () => void;
}) {
  return (
    <View style={[styles.root, styles.resultRoot]}>
      <StatusBar hidden />
      {Platform.OS === 'android' ? <NavigationBar hidden /> : null}
      <View style={styles.center}>
        <View style={[styles.starCircle, { backgroundColor: Palette.orange }]}>
          <Ionicons name="checkmark" size={44} color={Palette.green} />
        </View>
        <Txt variant="hero" center>
          Harika!
        </Txt>
        <Txt variant="body" color={Palette.textDim} center>
          Odak süren tamamlandı. {minutes} dakika.
        </Txt>

        <View style={styles.xpChip}>
          <Txt variant="section" color={Accent}>
            +{xp} XP
          </Txt>
        </View>

        {taskCompleted ? (
          <View style={styles.completedTaskBadge}>
            <Ionicons name="checkmark-done-circle" size={18} color={Palette.green} />
            <Txt variant="smallStrong" color={Palette.green}>
              Pomodoro görevin otomatik tamamlandı!
            </Txt>
          </View>
        ) : null}

        <SmartBreakCoach />

        <SolidButton label="Devam Et" color={Accent} onPress={onDone} style={{ marginTop: Space.sm }} />
      </View>
    </View>
  );
}

function DiscardedScreen({ onDone }: { onDone: () => void }) {
  return (
    <View style={[styles.root, styles.resultRoot]}>
      <StatusBar hidden />
      {Platform.OS === 'android' ? <NavigationBar hidden /> : null}

      <View style={styles.center}>
        <View style={[styles.starCircle, { backgroundColor: Palette.orange }]}>
          <Ionicons name="alarm" size={40} color={Palette.pink} />
        </View>
        <Txt variant="title" center>
          Odak süren bitirildi.
        </Txt>
        <Txt variant="body" color={Palette.textDim} center>
          Süre kaydedilmedi.
        </Txt>

        <SolidButton label="Tamam" color={Palette.pink} onPress={onDone} style={styles.gapTop} />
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

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Palette.focusBg,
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
    width: 280,
    height: 280,
    borderRadius: 140,
  },
  bigTimer: {
    ...Type.timer,
    fontSize: 64,
    lineHeight: 72,
    color: Palette.orange,
  },
  pausedNotice: {
    gap: 2,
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
