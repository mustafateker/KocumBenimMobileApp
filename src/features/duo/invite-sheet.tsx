import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Modal,
  ScrollView,
  Share,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NeonButton, PressScale } from '@/components/button';
import { Mascot } from '@/components/mascot';
import { Txt } from '@/components/ui';
import { CodeBoxes, DUO_ORANGE_DEEP } from '@/features/duo/partner-card';
import {
  INVITE_POLL_MS,
  describeRoomPlan,
  duoBonusNote,
  inviteMessage,
  roomFocusParams,
  shortSessions,
} from '@/features/duo/room';
import { fmt, getActiveLocale, getDict, useI18n } from '@/i18n';
import { trackEvent } from '@/lib/analytics';
import { createFocusRoom, getFocusRoom, leaveFocusRoom, sendFocusRoomHeartbeat } from '@/lib/api';
import { ApiError, apiMediaUrl } from '@/lib/api-client';
import { useSession } from '@/lib/session';
import { useSubscription } from '@/lib/subscription';
import type { FocusRoom, FocusRoomPlanInput } from '@/lib/types';
import { canHostDuoRoom, markFreeDuoHostUsed } from '@/lib/usage-limits';
import { Font, Palette, Radius, Space, pillRadius } from '@/theme/tokens';

export type DuoInviteRequest = {
  plan: FocusRoomPlanInput;
  /** Odaya geçerken odak ekranına eklenecek parametreler (planItemId vb.). */
  hostParams?: Record<string, string>;
  /** "Yalnız başla": davet kapanır, aynı plan tek başına açılır. */
  soloParams: Record<string, string>;
  /** Analitik: daveti açan ekran. */
  source: 'home' | 'study_plan';
};

/** Sayfa kapanırken yeni ekran açılmasın diye kısa bekleme (ms). */
const SHEET_CLOSE_MS = 350;

/**
 * "Arkadaşınla çalış" daveti. `open` ile planı verilen sayfa açılır; arkadaş
 * katılınca odak ekranına beraber, "Yalnız başla" ile tek başına geçilir.
 */
export function useDuoInvite() {
  const router = useRouter();
  const { user } = useSession();
  const { isPro, presentPaywall, verifyIsPro } = useSubscription();
  const [request, setRequest] = useState<(DuoInviteRequest & { key: number }) | null>(null);

  const open = useCallback(
    async (next: DuoInviteRequest) => {
      const effectivePro = isPro || (await verifyIsPro());
      const allowed = await canHostDuoRoom(effectivePro, user?.id);
      if (!allowed) {
        const upgraded = await presentPaywall('duo_host');
        if (!upgraded) return;
      }
      setRequest({ ...next, key: Date.now() });
      trackEvent('duo_invite_opened', { source: next.source });
    },
    [isPro, presentPaywall, user?.id, verifyIsPro]
  );

  const goFocus = useCallback(
    (params: Record<string, string>) => {
      setRequest(null);
      setTimeout(() => router.push({ pathname: '/focus', params }), SHEET_CLOSE_MS);
    },
    [router]
  );

  const close = useCallback(() => setRequest(null), []);

  const sheet = request ? (
    <DuoInviteSheet
      key={request.key}
      plan={request.plan}
      onClose={close}
      onStart={(room) => goFocus(roomFocusParams(room, request.hostParams))}
      onSolo={() => goFocus(request.soloParams)}
    />
  ) : null;

  return { open, sheet };
}

function errorText(err: unknown): string {
  const locale = getActiveLocale();
  if (locale === 'tr' && err instanceof ApiError && err.message) return err.message;
  return getDict(locale).duo.inviteError;
}

function DuoInviteSheet({
  plan,
  onClose,
  onStart,
  onSolo,
}: {
  plan: FocusRoomPlanInput;
  onClose: () => void;
  onStart: (room: FocusRoom) => void;
  onSolo: () => void;
}) {
  const { dict } = useI18n();
  const { user } = useSession();
  const { isPro } = useSubscription();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();

  const [room, setRoom] = useState<FocusRoom | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Her artışta yeni davet kodu alınır (ilk açılış, tekrar dene, süresi doldu). */
  const [attempt, setAttempt] = useState(0);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  /** Sunucu saati ile cihaz saati arasındaki fark; geri sayım sunucuya göre. */
  const [skewMs, setSkewMs] = useState(0);

  /** Odaya geçildi ya da davet kapatıldı: bir daha işlem yapılmaz. */
  const doneRef = useRef(false);
  const roomRef = useRef<FocusRoom | null>(null);
  const onStartRef = useRef(onStart);

  useEffect(() => {
    roomRef.current = room;
    onStartRef.current = onStart;
  });

  /* Davet kodu al. */
  useEffect(() => {
    let cancelled = false;
    createFocusRoom(plan)
      .then((created) => {
        if (cancelled || doneRef.current) {
          leaveFocusRoom(created.id).catch(() => {});
          return;
        }
        setSkewMs(Date.parse(created.serverTime) - Date.now());
        setNowMs(Date.now());
        setRoom(created);
        if (!isPro) {
          void markFreeDuoHostUsed(user?.id);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(errorText(err));
      });
    return () => {
      cancelled = true;
    };
  }, [plan, attempt, isPro, user?.id]);

  /* Sayfa kapanırsa (geri tuşu, ekrandan çıkış) açık davet de kapanır. */
  useEffect(
    () => () => {
      const current = roomRef.current;
      if (!doneRef.current && current) {
        doneRef.current = true;
        leaveFocusRoom(current.id).catch(() => {});
      }
    },
    []
  );

  const begin = useCallback((next: FocusRoom) => {
    if (doneRef.current) return;
    doneRef.current = true;
    trackEvent('duo_room_started', { role: 'host' });
    onStartRef.current(next);
  }, []);

  const roomId = room?.id ?? null;
  const waiting = room?.status === 'waiting';

  /* Arkadaşın katılmasını bekle. */
  useEffect(() => {
    if (!roomId || !waiting) return;
    const check = async () => {
      if (doneRef.current) return;
      try {
        const next = await getFocusRoom(roomId);
        if (doneRef.current) return;
        if (next.status === 'active' && next.partner) {
          begin(next);
          return;
        }
        if (next.status !== 'waiting') setRoom(next);
      } catch {
        // Ağ hatası: bir sonraki denemede.
      }
    };
    const id = setInterval(() => {
      if (AppState.currentState === 'active') void check();
    }, INVITE_POLL_MS);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        setNowMs(Date.now());
        void check();
      } else if (state === 'background') {
        // Kodu paylaşmak için uygulamadan çıktı: arkadaşı katılınca bildirim gitsin.
        sendFocusRoomHeartbeat(roomId, {
          phase: 'waiting',
          session: 1,
          remainingSec: 0,
          away: true,
        }).catch(() => {});
      }
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [begin, roomId, waiting]);

  /* Kodun kalan süresi. */
  useEffect(() => {
    if (!waiting) return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [waiting]);

  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(id);
  }, [copied]);

  const close = useCallback(() => {
    if (!doneRef.current) {
      doneRef.current = true;
      const current = roomRef.current;
      if (current) leaveFocusRoom(current.id).catch(() => {});
      trackEvent('duo_invite_cancelled', { had_code: Boolean(current) });
    }
    onClose();
  }, [onClose]);

  const startSolo = useCallback(async () => {
    if (doneRef.current || busy) return;
    const current = roomRef.current;
    setBusy(true);
    if (current) {
      // Arkadaşı tam bu sırada katıldıysa beraber başlanır.
      try {
        const latest = await getFocusRoom(current.id);
        if (latest.status === 'active' && latest.partner) {
          begin(latest);
          return;
        }
      } catch {}
      if (doneRef.current) return;
      leaveFocusRoom(current.id).catch(() => {});
    }
    doneRef.current = true;
    trackEvent('duo_invite_solo', { had_code: Boolean(current) });
    onSolo();
  }, [begin, busy, onSolo]);

  const retry = useCallback(() => {
    setError(null);
    setRoom(null);
    setAttempt((n) => n + 1);
  }, []);

  const code = room?.code ?? '';
  const link = code ? apiMediaUrl(`/beraber/${code}`) : '';

  const share = useCallback(async () => {
    if (!code) return;
    try {
      const result = await Share.share({
        message: inviteMessage(code, plan.title, link),
      });
      if (result.action === Share.sharedAction) trackEvent('duo_invite_shared', { method: 'share' });
    } catch {}
  }, [code, link, plan.title]);

  const copy = useCallback(async () => {
    if (!link) return;
    try {
      await Clipboard.setStringAsync(link);
      setCopied(true);
      trackEvent('duo_invite_shared', { method: 'copy' });
    } catch {}
  }, [link]);

  const expiresAtMs = room?.expiresAt ? Date.parse(room.expiresAt) : null;
  const remainingSec = expiresAtMs ? Math.max(0, Math.round((expiresAtMs - (nowMs + skewMs)) / 1000)) : null;
  const expired = Boolean(room) && (!waiting || remainingSec === 0);
  const details = describeRoomPlan(plan);
  const multi = plan.sessionSecs.length > 1;
  const mascotSize = height < 720 ? 76 : 104;
  const expiryLabel =
    remainingSec === null
      ? ''
      : remainingSec >= 60
        ? fmt(dict.duo.expiresMin, { n: Math.ceil(remainingSec / 60) })
        : fmt(dict.duo.expiresSec, { n: remainingSec });

  return (
    <Modal visible transparent animationType="slide" statusBarTranslucent onRequestClose={close}>
      <View style={styles.overlay}>
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, Space.lg) + Space.xs }]}>
          <View style={styles.handle} />
          <PressScale
            onPress={close}
            scaleTo={0.9}
            hitSlop={8}
            style={styles.closeWrap}
            accessibilityLabel={dict.common.close}
          >
            <View style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={Palette.textDim} />
            </View>
          </PressScale>

          <ScrollView bounces={false} showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
            <Mascot mood="wink" width={mascotSize} />

            <View style={styles.titleBlock}>
              <Txt variant="title" center>
                {dict.duo.inviteTitle}
              </Txt>
              <Txt variant="body" color={Palette.textDim} center>
                {dict.duo.inviteSub}
              </Txt>
            </View>

            <View style={styles.chips}>
              <View style={styles.chip}>
                <Txt variant="smallStrong" numberOfLines={1}>
                  {plan.title}
                </Txt>
              </View>
              <View style={styles.chip}>
                <Txt variant="smallStrong">{shortSessions(plan)}</Txt>
              </View>
              {multi ? (
                <View style={[styles.chip, styles.chipAccent]}>
                  <Txt variant="smallStrong" color="#8A3D0F" style={styles.bold}>
                    {fmt(dict.duo.totalPrefix, { total: details.total })}
                  </Txt>
                </View>
              ) : null}
            </View>

            <View style={styles.bonusRow}>
              <Ionicons name="people-outline" size={15} color={DUO_ORANGE_DEEP} />
              <Txt variant="tiny" color={Palette.textDim} style={styles.shrink}>
                {duoBonusNote(plan)}
              </Txt>
            </View>

            {error ? (
              <View style={styles.stateBlock}>
                <Txt variant="small" color={Palette.pink} center>
                  {error}
                </Txt>
                <NeonButton label={dict.errors.retry} icon="refresh" full onPress={retry} />
                <SoloLink onPress={startSolo} busy={busy} />
              </View>
            ) : !room ? (
              <View style={[styles.stateBlock, styles.loadingBlock]}>
                <ActivityIndicator color={Palette.text} />
                <Txt variant="small" color={Palette.textDim}>
                  {dict.duo.preparingCode}
                </Txt>
              </View>
            ) : expired ? (
              <View style={styles.stateBlock}>
                <View style={styles.expiredIcon}>
                  <Ionicons name="time-outline" size={22} color={DUO_ORANGE_DEEP} />
                </View>
                <Txt variant="bodyStrong" center>
                  {dict.duo.codeExpiredTitle}
                </Txt>
                <Txt variant="small" color={Palette.textDim} center>
                  {dict.duo.codeExpiredSub}
                </Txt>
                <NeonButton label={dict.duo.newCodeBtn} icon="refresh" full onPress={retry} />
                <SoloLink onPress={startSolo} busy={busy} />
              </View>
            ) : (
              <>
                <View style={styles.codeBlock}>
                  <Txt variant="tiny" color={Palette.textDim} style={styles.codeLabel}>
                    {dict.duo.yourInviteCode}
                  </Txt>
                  <CodeBoxes code={code} />
                  <View style={styles.expiryRow}>
                    <Ionicons name="time-outline" size={14} color={Palette.textDim} />
                    <Txt variant="small" color={Palette.textDim}>
                      {expiryLabel}
                    </Txt>
                  </View>
                </View>

                <View style={styles.actions}>
                  <NeonButton label={dict.duo.shareCodeBtn} icon="share-outline" size="lg" full onPress={share} />
                  <PressScale onPress={copy} scaleTo={0.97} accessibilityLabel={dict.duo.copyLinkBtn}>
                    <View style={[styles.copyBtn, copied && styles.copyBtnDone]}>
                      <Ionicons
                        name={copied ? 'checkmark' : 'link-outline'}
                        size={18}
                        color={copied ? Palette.green : Palette.text}
                      />
                      <Txt variant="bodyStrong" color={copied ? Palette.green : Palette.text}>
                        {copied ? dict.duo.copiedBtn : dict.duo.copyLinkBtn}
                      </Txt>
                    </View>
                  </PressScale>
                </View>

                <View style={styles.waitRow}>
                  <View style={styles.waitText}>
                    <PulseDot />
                    <Txt variant="smallStrong" numberOfLines={1} style={styles.shrink}>
                      {dict.duo.waitingFriend}
                    </Txt>
                  </View>
                  <PressScale onPress={startSolo} disabled={busy} scaleTo={0.95} accessibilityLabel={dict.duo.startSoloBtn}>
                    <View style={styles.soloBtn}>
                      {busy ? (
                        <ActivityIndicator size="small" color={Palette.text} />
                      ) : (
                        <Txt variant="smallStrong" color={Palette.purple} style={styles.bold}>
                          {dict.duo.startSoloBtn}
                        </Txt>
                      )}
                    </View>
                  </PressScale>
                </View>
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function SoloLink({ onPress, busy }: { onPress: () => void; busy: boolean }) {
  const { dict } = useI18n();
  return (
    <PressScale onPress={onPress} disabled={busy} scaleTo={0.95} hitSlop={6}>
      <Txt variant="smallStrong" color={Palette.textDim} style={styles.soloLink}>
        {dict.duo.startSoloBtn}
      </Txt>
    </PressScale>
  );
}

/** "Bekleniyor" noktası: hafifçe nefes alan halka. */
function PulseDot() {
  const pulse = useSharedValue(0);

  useEffect(() => {
    pulse.value = withRepeat(withTiming(1, { duration: 1100 }), -1, true);
  }, [pulse]);

  const haloStyle = useAnimatedStyle(() => ({
    opacity: 0.35 - pulse.value * 0.25,
    transform: [{ scale: 1 + pulse.value * 0.6 }],
  }));

  return (
    <View style={styles.dotWrap}>
      <Animated.View style={[styles.dotHalo, haloStyle]} />
      <View style={styles.dot} />
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: Palette.overlay,
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '94%',
    backgroundColor: Palette.surface,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    paddingTop: 10,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#E3DDD8',
  },
  closeWrap: {
    position: 'absolute',
    top: 14,
    right: 16,
    zIndex: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Palette.surfaceHi,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: Space.xl,
    paddingTop: Space.xs,
  },
  titleBlock: {
    alignItems: 'center',
    gap: 6,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  chip: {
    maxWidth: '100%',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: pillRadius(32),
    backgroundColor: Palette.surfaceHi,
  },
  chipAccent: {
    backgroundColor: 'rgba(251, 174, 117, 0.22)',
  },
  bold: {
    fontFamily: Font.bold,
  },
  shrink: {
    flexShrink: 1,
  },
  bonusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: -4,
  },
  codeBlock: {
    alignItems: 'center',
    gap: 8,
    alignSelf: 'stretch',
  },
  codeLabel: {
    fontFamily: Font.bold,
    letterSpacing: 0.8,
  },
  expiryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actions: {
    alignSelf: 'stretch',
    gap: 10,
  },
  copyBtn: {
    height: 50,
    borderRadius: pillRadius(50),
    borderWidth: 1.5,
    borderColor: '#E3DDD8',
    backgroundColor: Palette.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  copyBtnDone: {
    borderColor: Palette.green,
    backgroundColor: Palette.greenSoft,
  },
  waitRow: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 6,
    paddingRight: 6,
    paddingLeft: 16,
    borderRadius: pillRadius(48),
    backgroundColor: Palette.surfaceHi,
  },
  waitText: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  soloBtn: {
    height: 36,
    minWidth: 104,
    paddingHorizontal: 14,
    borderRadius: pillRadius(36),
    backgroundColor: Palette.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  soloLink: {
    paddingVertical: 6,
  },
  stateBlock: {
    alignSelf: 'stretch',
    alignItems: 'center',
    gap: 10,
    paddingTop: 4,
  },
  loadingBlock: {
    paddingVertical: Space.xl,
  },
  expiredIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(251, 174, 117, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotWrap: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotHalo: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#F47732',
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#F47732',
  },
});
