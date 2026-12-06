import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeInDown, FadeOutUp } from 'react-native-reanimated';

import { PressScale } from '@/components/button';
import { Txt } from '@/components/ui';
import { ROOM_CODE_LENGTH, getReactions, memberStatus, type MemberStatusKey } from '@/features/duo/room';
import type { RoomToast, RoomToastKind } from '@/features/duo/use-focus-room';
import { useI18n } from '@/i18n';
import { getCharacterForLevel } from '@/lib/gamification';
import type { FocusRoom, FocusRoomReactionKind } from '@/lib/types';
import { Font, OnColor, Palette, pillRadius } from '@/theme/tokens';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** Koyu odak zemininden bir ton açık kart yüzeyi (oturum akışı sayfasıyla aynı). */
export const DUO_CARD_BG = '#4A4975';
/** Koyu zeminde ikincil metin. */
export const DUO_TEXT_DIM = 'rgba(255, 255, 255, 0.78)';
const MINT = '#6EE7B7';
const ROSE_LIGHT = '#FDA4AF';
/** Turuncu yüzeylerde okunur koyu turuncu (ikon ve vurgu). */
export const DUO_ORANGE_DEEP = '#C2571B';
const AVATAR_BG_DARK = '#FFE9D9';
const AVATAR_BG_LIGHT = 'rgba(251, 174, 117, 0.22)';

const STATUS_TONE: Record<MemberStatusKey, { text: string; dot: string }> = {
  focus: { text: MINT, dot: Palette.green },
  done: { text: MINT, dot: Palette.green },
  break: { text: Palette.orange, dot: Palette.orange },
  paused: { text: Palette.orange, dot: Palette.orange },
  away: { text: DUO_TEXT_DIM, dot: Palette.textFaint },
  left: { text: ROSE_LIGHT, dot: Palette.pink },
  connecting: { text: DUO_TEXT_DIM, dot: Palette.textFaint },
  waiting: { text: DUO_TEXT_DIM, dot: Palette.textFaint },
};

const TOAST_ICON: Record<RoomToastKind, IconName> = {
  super: 'thumbs-up',
  fire: 'flame',
  keepGoing: 'rocket',
  partnerDone: 'checkmark-circle',
  partnerLeft: 'log-out-outline',
};

const REACTION_ICON: Record<FocusRoomReactionKind, IconName> = {
  super: 'thumbs-up-outline',
  fire: 'flame-outline',
  keepGoing: 'rocket-outline',
};

/** Seviye karakteri; yuvarlak, sıcak zeminde. */
export function DuoAvatar({
  level,
  size,
  tone = 'dark',
  dim,
  borderColor,
  style,
}: {
  level: number;
  size: number;
  tone?: 'dark' | 'light';
  dim?: boolean;
  borderColor?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: tone === 'dark' ? AVATAR_BG_DARK : AVATAR_BG_LIGHT,
          opacity: dim ? 0.55 : 1,
        },
        borderColor ? { borderWidth: 2, borderColor } : null,
        styles.avatar,
        style,
      ]}
    >
      <Image source={getCharacterForLevel(level)} style={styles.fill} contentFit="contain" />
    </View>
  );
}

/**
 * Davet kodu kutuları. `display`: davet sayfasında gösterilen kod;
 * `input`: koda katıl ekranında yazılan kod (sıradaki kutu vurgulanır).
 */
export function CodeBoxes({
  code,
  variant = 'display',
  focused,
  error,
}: {
  code: string;
  variant?: 'display' | 'input';
  focused?: boolean;
  error?: boolean;
}) {
  const { dict } = useI18n();
  const chars = Array.from({ length: ROOM_CODE_LENGTH }, (_, i) => code[i] ?? '');
  const active = focused ? Math.min(code.length, ROOM_CODE_LENGTH - 1) : -1;
  return (
    <View
      style={[styles.codeRow, variant === 'input' && styles.codeRowInput]}
      accessible
      accessibilityLabel={code ? `${dict.duo.yourInviteCode} ${code.split('').join(' ')}` : dict.duo.yourInviteCode}
    >
      {chars.map((ch, i) => (
        <View
          key={i}
          style={[
            variant === 'display' ? styles.codeBox : styles.codeInputBox,
            variant === 'input' && i === active && styles.codeInputActive,
            error && styles.codeInputError,
          ]}
        >
          <Txt style={styles.codeChar}>{ch}</Txt>
        </View>
      ))}
    </View>
  );
}

/** Odak ekranının üstünde: iki karakter ve "Beraber Odak". */
export function RoomHeaderPill({ myLevel, partnerLevel }: { myLevel: number; partnerLevel: number | null }) {
  const { dict } = useI18n();
  return (
    <View style={styles.headerPill}>
      <View style={styles.headerAvatars}>
        <DuoAvatar level={myLevel} size={32} borderColor={Palette.focusBg} />
        {partnerLevel ? (
          <DuoAvatar level={partnerLevel} size={32} borderColor={Palette.focusBg} style={styles.headerAvatarOverlap} />
        ) : (
          <View style={[styles.headerAvatarEmpty, styles.headerAvatarOverlap]}>
            <Ionicons name="person" size={14} color={DUO_TEXT_DIM} />
          </View>
        )}
      </View>
      <Txt variant="smallStrong" color={OnColor} style={styles.bold}>
        {dict.duo.title}
      </Txt>
    </View>
  );
}

/** Hazır tepkiler: Süper / Ateş / Hadi devam! (gönderdikten sonra kısa bekleme). */
export function ReactionRow({
  onReact,
  cooldown,
  lastSent,
  tone = 'dark',
}: {
  onReact: (kind: FocusRoomReactionKind) => void;
  cooldown: boolean;
  lastSent: FocusRoomReactionKind | null;
  tone?: 'dark' | 'light';
}) {
  useI18n();
  const reactions = getReactions();
  return (
    <View style={styles.reactionRow}>
      {reactions.map((r) => {
        const primary = r.kind === 'keepGoing';
        const sent = lastSent === r.kind;
        const textColor = primary ? Palette.text : tone === 'dark' ? OnColor : Palette.text;
        return (
          <PressScale
            key={r.kind}
            onPress={() => onReact(r.kind)}
            disabled={cooldown}
            scaleTo={0.94}
            style={primary ? styles.reactionPrimaryWrap : styles.reactionWrap}
            accessibilityLabel={r.label}
          >
            <View
              style={[styles.reaction, tone === 'light' && styles.reactionLight, primary && styles.reactionPrimary]}
            >
              {sent ? (
                <Ionicons name="checkmark" size={16} color={primary ? Palette.text : Palette.orange} />
              ) : primary ? null : (
                <Ionicons
                  name={REACTION_ICON[r.kind]}
                  size={16}
                  color={tone === 'dark' ? Palette.orange : DUO_ORANGE_DEEP}
                />
              )}
              <Txt
                variant="smallStrong"
                color={textColor}
                style={primary ? styles.black : styles.bold}
                numberOfLines={1}
              >
                {r.label}
              </Txt>
            </View>
          </PressScale>
        );
      })}
    </View>
  );
}

function StatusDot({ statusKey }: { statusKey: MemberStatusKey }) {
  if (statusKey === 'done') {
    return (
      <View style={styles.doneBadge}>
        <Ionicons name="checkmark" size={11} color={OnColor} />
      </View>
    );
  }
  return <View style={[styles.statusDot, { backgroundColor: STATUS_TONE[statusKey].dot }]} />;
}

/**
 * Odak ekranında arkadaşın kartı: ne yaptığı (odakta, molada, bitirdi,
 * uygulamadan çıktı, ayrıldı) ve tepki düğmeleri.
 */
export function PartnerCard({
  room,
  meDone,
  onReact,
  cooldown,
  lastSent,
}: {
  room: FocusRoom | null;
  meDone?: boolean;
  onReact?: (kind: FocusRoomReactionKind) => void;
  cooldown: boolean;
  lastSent: FocusRoomReactionKind | null;
}) {
  const { dict } = useI18n();
  const partner = room?.partner ?? null;
  const status = memberStatus(partner, room?.plan, { meDone });
  const tone = STATUS_TONE[status.key];
  const muted = status.key === 'away' || status.key === 'left';
  const canReact = Boolean(onReact && room && partner && room.status === 'active' && !partner.left && !room.me?.left);

  return (
    <View style={[styles.card, muted && styles.cardMuted]}>
      <View style={styles.cardRow}>
        <View>
          <DuoAvatar level={partner?.level ?? 1} size={52} dim={muted} />
          <StatusDot statusKey={status.key} />
        </View>
        <View style={styles.cardText}>
          <View style={styles.cardTitleRow}>
            <Txt variant="bodyStrong" color={OnColor} numberOfLines={1} style={[styles.bold, styles.shrink]}>
              {partner?.name ?? dict.duo.friendFallback}
            </Txt>
            <Txt variant="smallStrong" color={tone.text} numberOfLines={1}>
              {status.title}
            </Txt>
          </View>
          {status.progress !== null ? (
            <View style={styles.track}>
              <View
                style={[
                  styles.trackFill,
                  {
                    width: `${Math.round(status.progress * 100)}%`,
                    backgroundColor: tone.text,
                  },
                ]}
              />
            </View>
          ) : null}
          <Txt variant="tiny" color={DUO_TEXT_DIM} numberOfLines={2} style={styles.detail}>
            {status.detail}
          </Txt>
        </View>
      </View>
      {canReact && onReact ? <ReactionRow onReact={onReact} cooldown={cooldown} lastSent={lastSent} /> : null}
    </View>
  );
}

/** Arkadaştan gelen tepki ya da haber; ekranın üstünde kısa süre görünür. */
export function ReactionToast({ toast, top }: { toast: RoomToast | null; top: number }) {
  return (
    <View pointerEvents="none" style={[styles.toastLayer, { top }]}>
      {toast ? (
        <Animated.View
          key={toast.id}
          entering={FadeInDown.springify().damping(16)}
          exiting={FadeOutUp.duration(200)}
          style={styles.toast}
          accessibilityLiveRegion="polite"
        >
          <View style={styles.toastIcon}>
            <Ionicons name={TOAST_ICON[toast.kind]} size={16} color={DUO_ORANGE_DEEP} />
          </View>
          <Txt variant="smallStrong" color={Palette.text} numberOfLines={2} style={styles.shrink}>
            <Txt variant="smallStrong" color={Palette.text} style={styles.black}>
              {toast.title}
            </Txt>{' '}
            {toast.message}
          </Txt>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    width: '100%',
    height: '100%',
  },
  avatar: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bold: {
    fontFamily: Font.bold,
  },
  black: {
    fontFamily: Font.black,
  },
  shrink: {
    flexShrink: 1,
  },
  codeRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  codeRowInput: {
    alignSelf: 'stretch',
  },
  codeBox: {
    width: 46,
    height: 56,
    borderRadius: 14,
    backgroundColor: Palette.surfaceHi,
    alignItems: 'center',
    justifyContent: 'center',
  },
  codeInputBox: {
    flex: 1,
    height: 56,
    borderRadius: 14,
    backgroundColor: Palette.surface,
    borderWidth: 1.5,
    borderColor: '#E3DDD8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  codeInputActive: {
    borderWidth: 2,
    borderColor: Palette.orange,
  },
  codeInputError: {
    borderColor: Palette.pink,
  },
  codeChar: {
    fontFamily: Font.black,
    fontSize: 24,
    lineHeight: 30,
    color: Palette.text,
  },
  headerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
    paddingLeft: 4,
    paddingRight: 14,
    borderRadius: pillRadius(40),
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  headerAvatars: {
    flexDirection: 'row',
  },
  headerAvatarOverlap: {
    marginLeft: -10,
  },
  headerAvatarEmpty: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: Palette.focusBg,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reactionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  reactionWrap: {
    flex: 1,
  },
  reactionPrimaryWrap: {
    flex: 1.4,
  },
  reaction: {
    height: 44,
    borderRadius: pillRadius(44),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  reactionLight: {
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: '#ECE6E1',
  },
  reactionPrimary: {
    backgroundColor: Palette.orange,
    borderWidth: 0,
  },
  card: {
    alignSelf: 'stretch',
    backgroundColor: DUO_CARD_BG,
    borderRadius: 28,
    padding: 16,
    gap: 14,
  },
  cardMuted: {
    backgroundColor: 'rgba(74, 73, 117, 0.55)',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cardText: {
    flex: 1,
    gap: 6,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
  },
  detail: {
    fontSize: 12,
    lineHeight: 17,
  },
  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    overflow: 'hidden',
  },
  trackFill: {
    height: 6,
    borderRadius: 3,
  },
  statusDot: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 3,
    borderColor: DUO_CARD_BG,
  },
  doneBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: DUO_CARD_BG,
    backgroundColor: Palette.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toastLayer: {
    position: 'absolute',
    left: 24,
    right: 24,
    alignItems: 'center',
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    maxWidth: '100%',
    paddingVertical: 8,
    paddingLeft: 8,
    paddingRight: 14,
    borderRadius: 22,
    backgroundColor: Palette.surface,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  toastIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(251, 174, 117, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
