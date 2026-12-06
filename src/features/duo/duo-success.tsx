import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { NavigationBar } from 'expo-navigation-bar';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NeonButton, PressScale } from '@/components/button';
import { Mascot, type MascotMood } from '@/components/mascot';
import { Txt } from '@/components/ui';
import { DUO_ORANGE_DEEP, DuoAvatar, ReactionRow, ReactionToast } from '@/features/duo/partner-card';
import { duoBonusXp, duoOutcome, memberStatus, type DuoOutcome } from '@/features/duo/room';
import type { RoomToast } from '@/features/duo/use-focus-room';
import { formatTotalDuration } from '@/features/focus/plan';
import { fmt, useI18n } from '@/i18n';
import type { FocusRoom, FocusRoomReactionKind } from '@/lib/types';
import { Accent, Elevation, Font, Palette, Space, pillRadius } from '@/theme/tokens';

const MASCOT_MOOD: Record<DuoOutcome['key'], MascotMood> = {
  together: 'cheer',
  waiting: 'happy',
  partnerLeft: 'happy',
  iLeft: 'think',
  notCounted: 'think',
  unknown: 'happy',
};

/** "Beraber başardınız!" ekranındaki küçük konfeti noktaları. */
const CONFETTI = [
  { left: 52, top: 92, size: 10, color: Palette.orange, radius: 5, rotate: 0 },
  { right: 60, top: 70, size: 8, color: Palette.purple, radius: 2, rotate: 20 },
  { left: 86, top: 212, size: 7, color: Palette.green, radius: 4, rotate: 0 },
  {
    right: 78,
    top: 190,
    size: 12,
    color: 'rgba(244, 119, 50, 0.55)',
    radius: 6,
    rotate: 0,
  },
  {
    right: 40,
    top: 138,
    size: 6,
    height: 14,
    color: Palette.orange,
    radius: 3,
    rotate: -25,
  },
] as const;

/**
 * Beraber Odak sonucu: ikisi de bitirdiyse "Beraber başardınız!", önce
 * bitirdiyse arkadaşını bekler (ve moral verebilir), biri yarıda bıraktıysa
 * yalnızca kendi kazandığı XP görünür.
 */
export function DuoSuccessScreen({
  room,
  reason,
  minutes,
  xp,
  duoXp,
  myLevel,
  planCompleted,
  onReact,
  cooldown,
  lastSent,
  toast,
  onDone,
}: {
  room: FocusRoom | null;
  reason: 'done' | 'ended';
  /** Bu planda kaydedilen odak süresi (dk). */
  minutes: number;
  /** Odak ve plan bonusu XP'si (beraber bonusu hariç). */
  xp: number;
  /** Son oturum kaydında gelen beraber bonusu (arkadaş önce bitirdiyse). */
  duoXp: number;
  myLevel: number;
  planCompleted?: boolean;
  onReact: (kind: FocusRoomReactionKind) => void;
  cooldown: boolean;
  lastSent: FocusRoomReactionKind | null;
  /** Arkadaştan gelen tepki (önce bitirip beklerken). */
  toast: RoomToast | null;
  onDone: () => void;
}) {
  const { dict } = useI18n();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const outcome = duoOutcome(room, reason);
  const together = outcome.key === 'together';
  const partner = room?.partner ?? null;
  const name = partner?.name ?? dict.duo.friendFallback;
  const bonus = room?.me?.bonusXp ?? (duoXp > 0 ? duoXp : null);
  /** 20 dakikadan kısa planlarda beraber bonusu yok; beklerken bonus vaat edilmez. */
  const bonusPossible = room ? duoBonusXp(room.plan.totalWorkSec) > 0 : true;

  // Arkadaşı da bitirip bonus gelince kutlama titreşimi.
  const prevKeyRef = useRef(outcome.key);
  useEffect(() => {
    if (prevKeyRef.current !== 'together' && outcome.key === 'together' && Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    prevKeyRef.current = outcome.key;
  }, [outcome.key]);

  const partnerValue = (() => {
    if (!partner) return '—';
    if (outcome.pending) return memberStatus(partner, room?.plan, { meDone: true }).title;
    return formatTotalDuration(partner.focusMinutes * 60);
  })();
  const linked = together || outcome.pending || outcome.key === 'unknown';
  const mascotSize = height < 720 ? 120 : 160;
  const togetherDays = together ? (room?.togetherDays ?? null) : null;

  return (
    <View style={styles.root}>
      <StatusBar hidden />
      {Platform.OS === 'android' ? <NavigationBar hidden /> : null}

      {together
        ? CONFETTI.map((c, i) => (
            <View
              key={i}
              pointerEvents="none"
              style={[
                styles.confetti,
                {
                  top: insets.top + c.top,
                  width: c.size,
                  height: 'height' in c ? c.height : c.size,
                  borderRadius: c.radius,
                  backgroundColor: c.color,
                  transform: [{ rotate: `${c.rotate}deg` }],
                },
                'left' in c ? { left: c.left } : { right: c.right },
              ]}
            />
          ))
        : null}

      <View style={[styles.topBar, { paddingTop: insets.top + Space.sm }]}>
        <PressScale onPress={onDone} scaleTo={0.9} hitSlop={8} accessibilityLabel={dict.common.close}>
          <View style={styles.closeBtn}>
            <Ionicons name="close" size={18} color={Palette.text} />
          </View>
        </PressScale>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} bounces={false}>
        <Mascot mood={MASCOT_MOOD[outcome.key]} width={mascotSize} />

        <View style={styles.titleBlock}>
          <Txt style={styles.title} center>
            {outcome.title}
          </Txt>
          <Txt variant="body" color={Palette.textDim} center>
            {outcome.subtitle}
          </Txt>
        </View>

        <View style={styles.duoCard}>
          <View style={styles.duoSide}>
            <DuoAvatar level={room?.me?.level ?? myLevel} size={56} tone="light" />
            <Txt variant="smallStrong" color={Palette.textDim}>
              {dict.duo.youLabel}
            </Txt>
            <Txt style={styles.duoValue}>{formatTotalDuration(minutes * 60)}</Txt>
          </View>
          <View style={styles.duoMiddle}>
            <View style={[styles.linkCircle, !linked && styles.linkCircleMuted]}>
              <Ionicons
                name={linked ? 'link' : 'unlink-outline'}
                size={18}
                color={linked ? '#FFFFFF' : Palette.textDim}
              />
            </View>
            {linked ? (
              <Txt variant="tiny" color={Palette.textDim} style={styles.duoMiddleLabel}>
                {dict.duo.togetherUpper}
              </Txt>
            ) : null}
          </View>
          <View style={styles.duoSide}>
            <DuoAvatar level={partner?.level ?? 1} size={56} tone="light" dim={Boolean(partner?.left)} />
            <Txt variant="smallStrong" color={Palette.textDim} numberOfLines={1}>
              {name}
            </Txt>
            <Txt
              style={[styles.duoValue, outcome.pending && styles.duoValueStatus]}
              numberOfLines={outcome.pending ? 2 : 1}
            >
              {partnerValue}
            </Txt>
          </View>
        </View>

        <View style={styles.chips}>
          <View style={styles.chip}>
            <Ionicons name="star" size={14} color={Palette.orange} />
            <Txt variant="smallStrong" style={styles.bold}>
              {`+${xp} XP`}
            </Txt>
          </View>
          {bonus !== null && bonus > 0 ? (
            <View style={[styles.chip, styles.chipAccent]}>
              <Ionicons name="people-outline" size={14} color={DUO_ORANGE_DEEP} />
              <Txt variant="smallStrong" color="#8A3D0F" style={styles.bold}>
                {fmt(dict.duo.duoBonusXp, { bonus })}
              </Txt>
            </View>
          ) : outcome.pending && bonusPossible ? (
            <View style={[styles.chip, styles.chipPending]}>
              <Ionicons name="hourglass-outline" size={14} color={DUO_ORANGE_DEEP} />
              <Txt variant="smallStrong" color="#8A3D0F">
                {dict.duo.duoBonusWaiting}
              </Txt>
            </View>
          ) : null}
        </View>

        {planCompleted ? (
          <View style={styles.planBadge}>
            <Ionicons name="calendar-number" size={16} color={Palette.green} />
            <Txt variant="smallStrong" color={Palette.green}>
              {dict.focusUi.planCompletedBadge}
            </Txt>
          </View>
        ) : null}

        {togetherDays ? (
          <View style={styles.daysRow}>
            <Ionicons name="flame-outline" size={16} color={DUO_ORANGE_DEEP} />
            <Txt variant="smallStrong" color={Palette.textDim}>
              {togetherDays === 1
                ? fmt(dict.duo.firstTogetherDay, { name })
                : fmt(dict.duo.nthTogetherDay, { name, days: togetherDays })}
            </Txt>
          </View>
        ) : null}

        {outcome.pending ? (
          <View style={styles.cheerBlock}>
            <Txt variant="smallStrong" color={Palette.textDim} center>
              {dict.duo.cheerFriend}
            </Txt>
            <ReactionRow tone="light" onReact={onReact} cooldown={cooldown} lastSent={lastSent} />
            <Txt variant="tiny" color={Palette.textFaint} center>
              {bonusPossible ? dict.duo.leaveAnytimeBonus : dict.duo.leaveAnytimeNoBonus}
            </Txt>
          </View>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, Space.lg) }]}>
        <NeonButton label={dict.checkin.continueBtn} color={Accent} size="lg" full onPress={onDone} />
      </View>

      <ReactionToast toast={toast} top={insets.top + Space.sm + 52} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Palette.bg,
  },
  confetti: {
    position: 'absolute',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: Space.xl,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#ECE6E1',
    backgroundColor: Palette.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flexGrow: 1,
    alignItems: 'center',
    gap: Space.lg,
    paddingHorizontal: Space.xl,
    paddingBottom: Space.lg,
  },
  titleBlock: {
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontFamily: Font.black,
    fontSize: 28,
    lineHeight: 36,
    letterSpacing: -0.5,
    color: Palette.text,
  },
  bold: {
    fontFamily: Font.bold,
  },
  duoCard: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 18,
    paddingHorizontal: 16,
    borderRadius: 28,
    backgroundColor: Palette.surface,
    ...Elevation.md,
  },
  duoSide: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  duoValue: {
    fontFamily: Font.bold,
    fontSize: 20,
    lineHeight: 26,
    color: Palette.text,
  },
  duoValueStatus: {
    fontSize: 15,
    lineHeight: 20,
    color: Palette.textDim,
    textAlign: 'center',
  },
  duoMiddle: {
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 4,
  },
  duoMiddleLabel: {
    fontFamily: Font.bold,
    letterSpacing: 0.4,
  },
  linkCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Palette.purple,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkCircleMuted: {
    backgroundColor: Palette.surfaceHi,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: pillRadius(36),
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: '#ECE6E1',
  },
  chipAccent: {
    backgroundColor: 'rgba(251, 174, 117, 0.22)',
    borderColor: 'transparent',
  },
  chipPending: {
    backgroundColor: Palette.surface,
    borderColor: 'rgba(251, 174, 117, 0.6)',
    borderStyle: 'dashed',
  },
  planBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Space.md,
    paddingVertical: Space.xs,
    borderRadius: pillRadius(28),
    backgroundColor: Palette.greenSoft,
  },
  daysRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cheerBlock: {
    alignSelf: 'stretch',
    gap: 10,
  },
  footer: {
    paddingHorizontal: Space.xl,
    paddingTop: Space.sm,
  },
});
