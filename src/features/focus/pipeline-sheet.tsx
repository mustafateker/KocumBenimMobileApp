import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { Txt } from '@/components/ui';
import {
  FocusLight,
  FocusLightDim,
  FocusPipelineList,
  PHASE_ROW_PITCH,
  PhaseRow,
} from '@/features/focus/focus-pipeline';
import { phaseStatus, type FocusPhase } from '@/features/focus/plan';
import { fmt, useI18n } from '@/i18n';
import { Space } from '@/theme/tokens';

/** Tutamak şeridi + tek satırlık başlık yuvası. */
const HANDLE_AREA = 18;
const SLOT_HEIGHT = 52;
const HEADER_HEIGHT = HANDLE_AREA + SLOT_HEIGHT + Space.sm;
const SPRING = { damping: 22, stiffness: 220, mass: 0.9 };
/** Koyu odak zemininden bir ton açık, yarı saydam olmayan yüzey. */
const SHEET_BG = '#4A4975';

/** Kapalıyken ekranın altında kalan yükseklik; sayaç bu kadar yukarıda biter. */
export function pipelineSheetCollapsedHeight(bottomInset: number): number {
  return HEADER_HEIGHT + Math.max(bottomInset, Space.md);
}

type Props = {
  phases: FocusPhase[];
  index: number;
  paused: boolean;
  finished: boolean;
};

/**
 * Odak ekranının altından yukarı sürüklenen oturum akışı sayfası.
 * Kapalıyken yalnızca şu anki oturum ("1. Oturum · 60 dk — Devam ediyor"),
 * açılınca bekleyen oturum ve molalarla birlikte tüm akış görünür.
 * Tutamağa dokunmak da açıp kapatır.
 */
export function PipelineSheet({ phases, index, paused, finished }: Props) {
  const { dict } = useI18n();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const bottomPad = Math.max(insets.bottom, Space.md);
  const listHeight = Math.min(phases.length * PHASE_ROW_PITCH + Space.md, Math.round(height * 0.5));
  /** Kapalıyken sayfa liste yüksekliği kadar aşağıda durur. */
  const range = listHeight;

  const translateY = useSharedValue(range);
  const startY = useSharedValue(0);
  const [expanded, setExpanded] = useState(false);

  const haptic = useCallback(() => {
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
  }, []);

  const snapTo = useCallback(
    (open: boolean) => {
      translateY.set(withSpring(open ? 0 : range, SPRING));
      setExpanded(open);
    },
    [range, translateY]
  );

  // Liste yüksekliği değişirse (ekran döndü, adım sayısı) sayfa doğru yerde dursun.
  useEffect(() => {
    translateY.set(expanded ? 0 : range);
    // Yalnızca yükseklik değişince; açma/kapama snapTo ile yaylı yapılır.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range]);

  const gesture = useMemo(() => {
    const settle = (open: boolean) => {
      'worklet';
      translateY.set(withSpring(open ? 0 : range, SPRING));
      scheduleOnRN(setExpanded, open);
      scheduleOnRN(haptic);
    };
    const pan = Gesture.Pan()
      .activeOffsetY([-6, 6])
      .onStart(() => {
        startY.set(translateY.get());
      })
      .onUpdate((e) => {
        translateY.set(Math.min(range, Math.max(0, startY.get() + e.translationY)));
      })
      .onEnd((e) => {
        const open = e.velocityY < -500 ? true : e.velocityY > 500 ? false : translateY.get() < range / 2;
        settle(open);
      });
    const tap = Gesture.Tap().onEnd(() => {
      settle(translateY.get() > range / 2);
    });
    return Gesture.Exclusive(pan, tap);
  }, [haptic, range, startY, translateY]);

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: translateY.get() }] }));
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateY.get(), [0, range], [0.5, 0], Extrapolation.CLAMP),
  }));
  const currentStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateY.get(), [0, range * 0.5, range], [0, 0, 1], Extrapolation.CLAMP),
  }));
  const headerStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateY.get(), [0, range * 0.5, range], [1, 0, 0], Extrapolation.CLAMP),
  }));
  const listStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateY.get(), [0, range], [1, 0], Extrapolation.CLAMP),
  }));

  const current = phases[index];
  const totalSessions = phases.filter((p) => p.kind === 'work').length;
  const doneSessions = phases.filter((p, i) => p.kind === 'work' && phaseStatus(i, index, finished) === 'done').length;

  return (
    <>
      <Animated.View
        pointerEvents={expanded ? 'auto' : 'none'}
        style={[StyleSheet.absoluteFill, styles.backdrop, backdropStyle]}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => snapTo(false)}
          accessibilityRole="button"
          accessibilityLabel={dict.focusUi.pipelineTitle}
        />
      </Animated.View>

      <Animated.View style={[styles.sheet, { height: HEADER_HEIGHT + listHeight + bottomPad }, sheetStyle]}>
        <GestureDetector gesture={gesture}>
          <View
            style={styles.header}
            accessible
            accessibilityRole="button"
            accessibilityLabel={dict.focusUi.pipelineTitle}
            accessibilityActions={[{ name: 'activate' }]}
            onAccessibilityAction={(e) => {
              if (e.nativeEvent.actionName === 'activate') snapTo(!expanded);
            }}
          >
            <View style={styles.handle} />
            <View style={styles.slot}>
              {/* Kapalıyken: şu anki oturum */}
              <Animated.View style={[styles.slotLayer, currentStyle]} pointerEvents="none">
                <View style={styles.flex}>
                  {current ? (
                    <PhaseRow phase={current} status={phaseStatus(index, index, finished)} paused={paused} rail="none" />
                  ) : null}
                </View>
                <Ionicons name="chevron-up" size={18} color={FocusLightDim} />
              </Animated.View>
              {/* Açıkken: akış başlığı */}
              <Animated.View style={[styles.slotLayer, headerStyle]} pointerEvents="none">
                <View style={styles.flex}>
                  <Txt variant="tiny" color={FocusLightDim} style={styles.headerTitle}>
                    {dict.focusUi.pipelineTitle}
                  </Txt>
                  <Txt variant="smallStrong" color={FocusLight}>
                    {fmt(dict.focusUi.pipelineSummary, { done: doneSessions, total: totalSessions })}
                  </Txt>
                </View>
                <Ionicons name="chevron-down" size={18} color={FocusLightDim} />
              </Animated.View>
            </View>
          </View>
        </GestureDetector>

        <Animated.View
          pointerEvents={expanded ? 'auto' : 'none'}
          style={[{ height: listHeight }, listStyle]}
        >
          <FocusPipelineList phases={phases} index={index} paused={paused} finished={finished} />
        </Animated.View>
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: {
    backgroundColor: '#000000',
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: Space.lg,
    backgroundColor: SHEET_BG,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 16,
  },
  header: {
    height: HEADER_HEIGHT,
    paddingTop: 8,
  },
  handle: {
    alignSelf: 'center',
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(248, 246, 244, 0.32)',
  },
  slot: {
    height: SLOT_HEIGHT,
    marginTop: HANDLE_AREA - 12,
  },
  slotLayer: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
  },
  headerTitle: {
    letterSpacing: 0.8,
  },
});
