import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NeonButton, PressScale } from '@/components/button';
import { Txt } from '@/components/ui';
import { CodeBoxes, DUO_ORANGE_DEEP, DuoAvatar } from '@/features/duo/partner-card';
import {
  ROOM_CODE_LENGTH,
  describeRoomPlan,
  duoBonusNote,
  normalizeRoomCode,
  roomFocusParams,
} from '@/features/duo/room';
import { fmt, getActiveLocale, getDict, useI18n } from '@/i18n';
import { trackEvent } from '@/lib/analytics';
import { joinFocusRoom, previewFocusRoom } from '@/lib/api';
import { ApiError } from '@/lib/api-client';
import { useSession } from '@/lib/session';
import type { FocusRoomInvite } from '@/lib/types';
import { Accent, Elevation, Font, Palette, Space, pillRadius } from '@/theme/tokens';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

type Lookup = {
  code: string;
  invite: FocusRoomInvite | null;
  error: string | null;
};

function errorText(err: unknown): string {
  const locale = getActiveLocale();
  if (locale === 'tr' && err instanceof ApiError && err.message) return err.message;
  return getDict(locale).duo.joinError;
}

/**
 * Beraber Odak: arkadaşın gönderdiği kodla katılma. Paylaşılan bağlantı
 * (kocumbenimmobileapp://beraber?kod=KB7Q4M) bu ekranı kod dolu açar.
 */
export default function JoinFocusRoom() {
  const { kod } = useLocalSearchParams<{ kod?: string }>();
  const { dict } = useI18n();
  const { user, loading } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const inputRef = useRef<TextInput>(null);

  const [code, setCode] = useState(() => normalizeRoomCode(kod ?? ''));
  const [lookup, setLookup] = useState<Lookup | null>(null);
  const [joining, setJoining] = useState(false);
  const [focused, setFocused] = useState(false);
  /** "Tekrar dene": aynı kod yeniden kontrol edilir. */
  const [retryKey, setRetryKey] = useState(0);

  const signedIn = Boolean(user && user.role === 'student');
  const complete = code.length === ROOM_CODE_LENGTH;

  /* Kod tamamlanınca davet kontrol edilir (kim çağırıyor, plan ne). */
  useEffect(() => {
    if (!signedIn || !complete) return;
    let cancelled = false;
    previewFocusRoom(code)
      .then((invite) => {
        if (!cancelled) setLookup({ code, invite, error: null });
      })
      .catch((err) => {
        if (!cancelled) setLookup({ code, invite: null, error: errorText(err) });
      });
    return () => {
      cancelled = true;
    };
  }, [code, complete, signedIn, retryKey]);

  const retry = useCallback(() => {
    setLookup(null);
    setRetryKey((n) => n + 1);
  }, []);

  const onChangeText = useCallback((text: string) => {
    const next = normalizeRoomCode(text);
    setCode(next);
    if (next.length === ROOM_CODE_LENGTH) Keyboard.dismiss();
  }, []);

  const paste = useCallback(async () => {
    try {
      const text = normalizeRoomCode(await Clipboard.getStringAsync());
      if (text) onChangeText(text);
    } catch {}
  }, [onChangeText]);

  const goBack = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/student');
  }, [router]);

  const current = lookup && lookup.code === code ? lookup : null;
  const invite = current?.invite ?? null;
  const error = complete ? (current?.error ?? null) : null;
  const checking = complete && !current;

  const join = useCallback(async () => {
    if (!invite || joining) return;
    setJoining(true);
    try {
      const room = await joinFocusRoom(code);
      trackEvent('duo_room_started', { role: 'guest' });
      router.replace({ pathname: '/focus', params: roomFocusParams(room) });
    } catch (err) {
      setLookup({ code, invite: null, error: errorText(err) });
      setJoining(false);
    }
  }, [code, invite, joining, router]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={Palette.text} />
      </View>
    );
  }
  if (!signedIn) return <Redirect href="/login" />;

  const details = invite ? describeRoomPlan(invite.plan) : null;
  const labels = invite?.plan.labels?.length ? invite.plan.labels.join(' · ') : null;

  return (
    <View style={[styles.root, { paddingTop: insets.top + Space.sm }]}>
      <View style={styles.header}>
        <PressScale onPress={goBack} scaleTo={0.9} hitSlop={8} accessibilityLabel={dict.common.back}>
          <View style={styles.backBtn}>
            <Ionicons name="chevron-back" size={20} color={Palette.text} />
          </View>
        </PressScale>
        <Txt variant="bodyStrong" center style={styles.headerTitle}>
          {dict.duo.title}
        </Txt>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.titleBlock}>
          <Txt variant="title">{dict.duo.joinTitle}</Txt>
          <Txt variant="body" color={Palette.textDim}>
            {dict.duo.joinSub}
          </Txt>
        </View>

        <View>
          <CodeBoxes code={code} variant="input" focused={focused} error={Boolean(error)} />
          <TextInput
            ref={inputRef}
            value={code}
            onChangeText={onChangeText}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            autoFocus={!kod}
            autoCapitalize="characters"
            autoCorrect={false}
            autoComplete="off"
            spellCheck={false}
            caretHidden
            maxLength={16}
            returnKeyType="done"
            accessibilityLabel={dict.duo.yourInviteCode}
            style={styles.hiddenInput}
          />
        </View>

        {!complete ? (
          <PressScale onPress={paste} scaleTo={0.95} hitSlop={6} style={styles.pasteWrap}>
            <View style={styles.pasteBtn}>
              <Ionicons name="clipboard-outline" size={15} color={Palette.textDim} />
              <Txt variant="smallStrong" color={Palette.textDim}>
                {dict.duo.pasteCodeBtn}
              </Txt>
            </View>
          </PressScale>
        ) : null}

        {error ? (
          <View style={styles.errorRow}>
            <Ionicons name="alert-circle-outline" size={18} color={Palette.pink} />
            <Txt variant="small" color={Palette.pink} style={styles.shrink}>
              {error}
            </Txt>
            <PressScale onPress={retry} scaleTo={0.95} hitSlop={8}>
              <Txt variant="smallStrong" color={Palette.text}>
                {dict.errors.retry}
              </Txt>
            </PressScale>
          </View>
        ) : null}

        {checking ? (
          <View style={styles.checking}>
            <ActivityIndicator color={Palette.text} />
            <Txt variant="small" color={Palette.textDim}>
              {dict.duo.checkingInvite}
            </Txt>
          </View>
        ) : null}

        {invite && details ? (
          <>
            <View style={styles.card}>
              <View style={styles.hostRow}>
                <DuoAvatar level={invite.host.level} size={60} tone="light" />
                <View style={styles.flex}>
                  <Txt variant="bodyStrong" style={styles.bold} numberOfLines={1}>
                    {fmt(dict.duo.callingYou, { name: invite.host.name })}
                  </Txt>
                  <Txt variant="small" color={Palette.textDim} numberOfLines={1}>
                    {invite.host.levelTitle
                      ? `${fmt(dict.profile.levelPrefix, { n: invite.host.level })} · ${invite.host.levelTitle}`
                      : fmt(dict.profile.levelPrefix, { n: invite.host.level })}
                  </Txt>
                </View>
                <View style={styles.readyBadge}>
                  <Txt variant="tiny" color="#047857" style={styles.bold}>
                    {dict.duo.readyBadge}
                  </Txt>
                </View>
              </View>

              <View style={styles.divider} />

              <PlanRow
                icon="book-outline"
                title={invite.plan.title}
                subtitle={labels ?? dict.duo.samePlanSub}
              />
              <PlanRow icon="timer-outline" title={details.sessions} subtitle={details.breaks} />

              <View style={styles.totalRow}>
                <View style={[styles.rowIcon, styles.rowIconAccent]}>
                  <Ionicons name="hourglass-outline" size={18} color={DUO_ORANGE_DEEP} />
                </View>
                <Txt variant="smallStrong" color={Palette.textDim} style={styles.flex}>
                  {dict.plan.totalWorkTime}
                </Txt>
                <Txt style={styles.totalValue}>{details.total}</Txt>
              </View>
            </View>

            <View style={styles.bonusRow}>
              <Ionicons name="people-outline" size={16} color={DUO_ORANGE_DEEP} />
              <Txt variant="small" color={Palette.textDim} style={styles.shrink}>
                {duoBonusNote(invite.plan)}
              </Txt>
            </View>

            <View style={styles.note}>
              <Ionicons name="information-circle-outline" size={18} color={DUO_ORANGE_DEEP} style={styles.noteIcon} />
              <Txt variant="small" color="#4A4870" style={styles.shrink}>
                {dict.duo.infoNote}
              </Txt>
            </View>
          </>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, Space.lg) }]}>
        <NeonButton
          label={joining ? dict.duo.joiningBtn : dict.duo.joinAndStartBtn}
          color={Accent}
          size="lg"
          full
          disabled={!invite || joining}
          onPress={join}
        />
        <PressScale onPress={goBack} scaleTo={0.95} hitSlop={6}>
          <Txt variant="smallStrong" color={Palette.textDim} style={styles.cancel}>
            {dict.common.cancel}
          </Txt>
        </PressScale>
      </View>
    </View>
  );
}

function PlanRow({ icon, title, subtitle }: { icon: IconName; title: string; subtitle: string | null }) {
  return (
    <View style={styles.planRow}>
      <View style={styles.rowIcon}>
        <Ionicons name={icon} size={18} color={Palette.purple} />
      </View>
      <View style={styles.flex}>
        <Txt variant="bodyStrong" numberOfLines={2}>
          {title}
        </Txt>
        {subtitle ? (
          <Txt variant="small" color={Palette.textDim} numberOfLines={2}>
            {subtitle}
          </Txt>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Palette.bg,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: Space.xl,
    paddingBottom: Space.sm,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#ECE6E1',
    backgroundColor: Palette.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
  },
  headerSpacer: {
    width: 44,
  },
  content: {
    paddingHorizontal: Space.xl,
    paddingTop: Space.md,
    paddingBottom: Space.xl,
    gap: Space.lg,
  },
  titleBlock: {
    gap: 4,
  },
  hiddenInput: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0.02,
    color: 'transparent',
    fontSize: 1,
  },
  pasteWrap: {
    alignSelf: 'center',
    marginTop: -Space.sm,
  },
  pasteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: -Space.xs,
  },
  shrink: {
    flexShrink: 1,
  },
  flex: {
    flex: 1,
  },
  bold: {
    fontFamily: Font.bold,
  },
  checking: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: Space.lg,
  },
  card: {
    backgroundColor: Palette.surface,
    borderRadius: 28,
    padding: 18,
    gap: 14,
    ...Elevation.md,
  },
  hostRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  readyBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: pillRadius(24),
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
  },
  divider: {
    height: 1,
    backgroundColor: '#F0EBE6',
  },
  planRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Palette.surfaceHi,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowIconAccent: {
    backgroundColor: 'rgba(251, 174, 117, 0.22)',
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 18,
    backgroundColor: Palette.bg,
  },
  totalValue: {
    fontFamily: Font.bold,
    fontSize: 18,
    lineHeight: 24,
    color: Palette.text,
  },
  bonusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 4,
    marginTop: -Space.xs,
  },
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 14,
    borderRadius: 18,
    backgroundColor: '#FFF4EC',
    borderWidth: 1,
    borderColor: 'rgba(244, 119, 50, 0.22)',
  },
  noteIcon: {
    marginTop: 1,
  },
  footer: {
    paddingHorizontal: Space.xl,
    paddingTop: Space.md,
    alignItems: 'center',
    gap: 8,
  },
  cancel: {
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
});
