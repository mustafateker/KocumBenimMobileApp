import { Ionicons } from '@expo/vector-icons';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { OnboardingPalette, Palette, Space } from '@/theme/tokens';

import { PressScale } from './button';
import { Mascot } from './mascot';
import { Txt } from './ui';

/** Pro'nun dört faydası; bağlama göre biri öne çıkar. */
export type ProBenefit = 'questions' | 'ai' | 'analysis' | 'ads';

const BENEFIT_TEXT: Record<ProBenefit, string> = {
  questions: 'Ayda 60 soru, reklam izlemeden',
  ai: 'Koçum ile sınırsız sohbet',
  analysis: 'Her gün sana özel koçluk analizi',
  ads: 'Reklamsız uygulama',
};

const BENEFIT_ORDER: ProBenefit[] = ['questions', 'ai', 'analysis', 'ads'];

/** Mağazadaki ücretsiz deneme; yalnızca mağaza gerçekten sunuyorsa gösterilir. */
export type TrialOffer = {
  /** "7 gün" */
  length: string;
  /** "Sonra ₺149,99 / ay" */
  then: string | null;
};

export type ProOfferContent = {
  title: string;
  subtitle: string;
  /** Öğrencinin kendi verisinden kısa bir kanıt: "Bu hafta 4 soru gönderdin, 3'ü cevaplandı". */
  proof?: string | null;
  primaryBenefit: ProBenefit;
  dismissLabel?: string;
};

type Props = {
  visible: boolean;
  content: ProOfferContent | null;
  trial: TrialOffer | null;
  onUpgrade: () => void;
  onDismiss: () => void;
};

/**
 * Mağaza paywall'ından önce açılan, bağlama özel fayda sayfası. Öğrenci önce neyi
 * kaybettiğini ve Pro'nun bu anda ona ne kazandıracağını görür; mağaza ekranı
 * ancak "Pro'yu incele" ile açılır.
 */
export function ProOfferSheet({ visible, content, trial, onUpgrade, onDismiss }: Props) {
  const insets = useSafeAreaInsets();
  if (!content) return null;

  const benefits = [content.primaryBenefit, ...BENEFIT_ORDER.filter((b) => b !== content.primaryBenefit)];

  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={onDismiss}>
      <View style={styles.root}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onDismiss} accessibilityLabel="Kapat" />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, Space.lg) + Space.sm }]}>
          <View style={styles.grabber} />
          <Mascot width={92} mood="happy" />

          <View style={styles.headText}>
            <Txt size={22} lineHeight={28} weight="black" center letterSpacing={-0.4}>
              {content.title}
            </Txt>
            <Txt size={14} lineHeight={20} weight="medium" color={Palette.textDim} center>
              {content.subtitle}
            </Txt>
          </View>

          {content.proof ? (
            <View style={styles.proof}>
              <Ionicons name="checkmark" size={14} color="#047857" />
              <Txt size={13} lineHeight={18} weight="semibold">
                {content.proof}
              </Txt>
            </View>
          ) : null}

          <View style={styles.benefits}>
            <Txt size={12} lineHeight={16} weight="bold" color={Palette.textDim} letterSpacing={0.6}>
              KOÇUM PRO İLE
            </Txt>
            {benefits.map((b, i) => {
              const primary = i === 0;
              return (
                <View key={b} style={styles.benefitRow}>
                  <View style={[styles.benefitDot, primary ? styles.benefitDotPrimary : styles.benefitDotSoft]}>
                    <Ionicons name="checkmark" size={13} color={primary ? '#FFFFFF' : OnboardingPalette.accentShadow} />
                  </View>
                  <Txt
                    size={primary ? 15 : 14}
                    lineHeight={primary ? 21 : 20}
                    weight={primary ? 'bold' : 'medium'}
                    style={styles.flex}
                  >
                    {BENEFIT_TEXT[b]}
                  </Txt>
                </View>
              );
            })}
          </View>

          {trial ? (
            <View style={styles.trial}>
              <View style={styles.trialPill}>
                <Txt size={14} lineHeight={18} weight="black" color="#8A3D0F">
                  {`${trial.length} ücretsiz dene`}
                </Txt>
              </View>
              <Txt size={12} lineHeight={17} weight="medium" color={Palette.textDim} center>
                {trial.then ? `${trial.then} · istediğin zaman iptal` : 'İstediğin zaman iptal'}
              </Txt>
            </View>
          ) : null}

          <View style={styles.actions}>
            <PressScale onPress={onUpgrade} scaleTo={0.98} accessibilityLabel="Pro'yu incele">
              <View style={styles.primaryBtn}>
                <Txt size={16} weight="bold" color="#FFFFFF">
                  {"Pro'yu incele"}
                </Txt>
              </View>
            </PressScale>
            <PressScale onPress={onDismiss} scaleTo={0.98} accessibilityLabel={content.dismissLabel ?? 'Şimdi değil'}>
              <View style={styles.textBtn}>
                <Txt size={15} weight="bold" color={Palette.focusBg}>
                  {content.dismissLabel ?? 'Şimdi değil'}
                </Txt>
              </View>
            </PressScale>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  root: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(45, 43, 82, 0.55)',
  },
  sheet: {
    backgroundColor: Palette.surface,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingTop: 10,
    paddingHorizontal: Space.xl,
    alignItems: 'center',
    gap: Space.md,
  },
  grabber: {
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#E3DDD8',
  },
  headText: {
    alignItems: 'center',
    gap: Space.xs,
  },
  proof: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Space.md,
    paddingVertical: 6,
    borderRadius: 15,
    backgroundColor: Palette.surfaceHi,
  },
  benefits: {
    alignSelf: 'stretch',
    padding: 16,
    borderRadius: 20,
    backgroundColor: Palette.bg,
    gap: 10,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  benefitDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  benefitDotPrimary: { backgroundColor: OnboardingPalette.accent },
  benefitDotSoft: { backgroundColor: OnboardingPalette.accentSoft },
  trial: {
    alignItems: 'center',
    gap: Space.xs,
  },
  trialPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 15,
    backgroundColor: OnboardingPalette.surfaceSelected,
  },
  actions: {
    alignSelf: 'stretch',
    gap: Space.xs,
  },
  primaryBtn: {
    height: 54,
    borderRadius: 27,
    backgroundColor: Palette.focusBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textBtn: {
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
