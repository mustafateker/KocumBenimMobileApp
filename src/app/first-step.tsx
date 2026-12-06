import { Ionicons } from '@expo/vector-icons';
import { Redirect, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PressScale } from '@/components/button';
import { Mascot } from '@/components/mascot';
import { Txt } from '@/components/ui';
import { firstStepPlan, focusXpFor } from '@/lib/activation';
import { trackEvent } from '@/lib/analytics';
import { useSession } from '@/lib/session';
import { OnboardingPalette, Palette, Space } from '@/theme/tokens';

const DURATION_OPTIONS = [15, 25] as const;

/**
 * Kurulum biter bitmez açılan "ilk 2 dakika" ekranı: sınıfa göre tek dokunuşla
 * ilk odak oturumu, ya da takıldığı ilk soruyu gönderme. Geçerse ana sayfada
 * aynı öneri "İlk adımın" kartı olarak kalır.
 */
export default function FirstStep() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { user } = useSession();
  const plan = firstStepPlan(user?.grade);
  const [minutes, setMinutes] = useState<number>(plan.minutes);

  useEffect(() => {
    trackEvent('first_step_shown', { surface: 'screen', grade: user?.grade ?? null, minutes: plan.minutes });
    // Yalnızca ekran açıldığında bir kez.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!user || user.role !== 'student') return <Redirect href="/" />;

  const firstName = user.nickname ?? user.name.split(' ')[0];

  const startFocus = () => {
    trackEvent('first_step_action', { surface: 'screen', action: 'focus', minutes, suggested: plan.minutes });
    // Odak bitince geri tuşu ana sayfaya dönsün: önce ana sayfa, üstüne odak.
    router.replace('/student');
    router.push({ pathname: '/focus', params: { seconds: String(minutes * 60) } });
  };

  const sendQuestion = () => {
    trackEvent('first_step_action', { surface: 'screen', action: 'question' });
    router.replace('/student/questions');
  };

  const skip = () => {
    trackEvent('first_step_action', { surface: 'screen', action: 'skip' });
    router.replace('/student');
  };

  // Üstteki yumuşak kavis: ekrandan geniş bir dairenin alt kenarı.
  const blobSize = width * 2.4;

  return (
    <View style={styles.root}>
      <View
        pointerEvents="none"
        style={[
          styles.blob,
          { width: blobSize, height: blobSize, borderRadius: blobSize / 2, top: 330 - blobSize, left: (width - blobSize) / 2 },
        ]}
      />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + Space.xl, paddingBottom: insets.bottom + Space.xl }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.doneChip}>
          <Ionicons name="checkmark" size={15} color={GreenText} />
          <Txt size={13} weight="bold" color={GreenText}>
            Kurulum tamam
          </Txt>
        </View>

        <Mascot width={100} mood="cheer" />

        <View style={styles.hello}>
          <Txt size={28} lineHeight={34} weight="black" letterSpacing={-0.5} center>
            {`Hazırsın, ${firstName}!`}
          </Txt>
          <Txt size={15} lineHeight={22} weight="medium" color={Palette.textDim} center>
            {plan.intro}
          </Txt>
        </View>

        <View style={styles.card}>
          <Txt size={11} lineHeight={16} weight="bold" letterSpacing={0.8} color={Palette.textDim}>
            SANA ÖNERİMİZ
          </Txt>
          <View style={styles.planRow}>
            <View style={styles.planIcon}>
              <Ionicons name="timer-outline" size={24} color={OnboardingPalette.accentShadow} />
            </View>
            <View style={styles.flex}>
              <Txt size={17} lineHeight={22} weight="bold">
                {plan.subject}
              </Txt>
              <Txt size={13} lineHeight={18} weight="medium" color={Palette.textDim}>
                İlk odak oturumun
              </Txt>
            </View>
          </View>
          <Txt size={14} lineHeight={20} weight="medium" color={Palette.textDim}>
            {"Bitince ilk XP'ni alırsın, serin başlar."}
          </Txt>
          <View style={styles.chips}>
            <View style={styles.chip}>
              <Ionicons name="flash" size={13} color={OnboardingPalette.accentShadow} />
              <Txt size={13} weight="bold" color={ChipText}>
                {`+${focusXpFor(minutes)} XP`}
              </Txt>
            </View>
            <View style={styles.chip}>
              <Ionicons name="flame" size={13} color={OnboardingPalette.accent} />
              <Txt size={13} weight="bold" color={ChipText}>
                Serinin 1. günü
              </Txt>
            </View>
          </View>
          <View style={styles.durationRow}>
            <Txt size={13} weight="semibold" color={Palette.textDim}>
              Süre
            </Txt>
            <View style={styles.segment} accessibilityRole="radiogroup" accessibilityLabel="Süre seç">
              {DURATION_OPTIONS.map((m) => {
                const selected = m === minutes;
                return (
                  <PressScale key={m} onPress={() => setMinutes(m)} scaleTo={0.96} accessibilityLabel={`${m} dakika`}>
                    <View style={[styles.segmentItem, selected && styles.segmentItemActive]}>
                      <Txt size={14} weight={selected ? 'bold' : 'semibold'} color={selected ? '#FFFFFF' : Palette.text}>
                        {`${m} dk`}
                      </Txt>
                    </View>
                  </PressScale>
                );
              })}
            </View>
          </View>
        </View>

        <View style={styles.actions}>
          <PressScale onPress={startFocus} scaleTo={0.98} accessibilityLabel={`${minutes} dakika odağı başlat`}>
            <View style={styles.primaryBtn}>
              <Ionicons name="play" size={18} color="#FFFFFF" />
              <Txt size={16} weight="bold" color="#FFFFFF">
                {`${minutes} dk odağı başlat`}
              </Txt>
            </View>
          </PressScale>
          <PressScale onPress={sendQuestion} scaleTo={0.98} accessibilityLabel="Takıldığın bir soruyu gönder">
            <View style={styles.secondaryBtn}>
              <Ionicons name="camera-outline" size={19} color={Palette.text} />
              <Txt size={15} weight="semibold">
                Takıldığın bir soruyu gönder
              </Txt>
            </View>
          </PressScale>
          <PressScale onPress={skip} scaleTo={0.98} accessibilityLabel="Şimdilik geç">
            <View style={styles.textBtn}>
              <Txt size={14} weight="semibold" color={Palette.textDim}>
                Şimdilik geç
              </Txt>
            </View>
          </PressScale>
        </View>
      </ScrollView>
    </View>
  );
}

const GreenText = '#047857';
const ChipText = '#8A3D0F';

const styles = StyleSheet.create({
  flex: { flex: 1 },
  root: {
    flex: 1,
    backgroundColor: Palette.bg,
    overflow: 'hidden',
  },
  blob: {
    position: 'absolute',
    backgroundColor: OnboardingPalette.heroGlow,
  },
  content: {
    paddingHorizontal: Space.xl,
    alignItems: 'center',
    gap: Space.md,
  },
  doneChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Space.md,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.75)',
  },
  hello: {
    alignItems: 'center',
    gap: Space.xs,
  },
  card: {
    alignSelf: 'stretch',
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: '#ECE6E1',
    borderRadius: 24,
    padding: 16,
    gap: Space.md,
    shadowColor: '#2D2B52',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 24,
    elevation: 2,
  },
  planRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
  },
  planIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: OnboardingPalette.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: OnboardingPalette.surfaceSelected,
  },
  durationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.md,
  },
  segment: {
    flexDirection: 'row',
    padding: 4,
    gap: 4,
    borderRadius: 22,
    backgroundColor: Palette.surfaceHi,
  },
  segmentItem: {
    height: 36,
    minWidth: 72,
    paddingHorizontal: 14,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentItemActive: {
    backgroundColor: Palette.focusBg,
  },
  actions: {
    alignSelf: 'stretch',
    gap: 10,
  },
  primaryBtn: {
    height: 54,
    borderRadius: 27,
    backgroundColor: Palette.focusBg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  secondaryBtn: {
    height: 48,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: '#E3DDD8',
    backgroundColor: Palette.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Space.sm,
  },
  textBtn: {
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
