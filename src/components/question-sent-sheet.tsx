import { Ionicons } from '@expo/vector-icons';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { coachDisplayName, etaPhrase } from '@/lib/activation';
import type { QuestionEta } from '@/lib/types';
import { OnboardingPalette, Palette, Space } from '@/theme/tokens';

import { PressScale } from './button';
import { Txt } from './ui';

const GreenText = '#047857';
const ChipText = '#8A3D0F';

type Props = {
  visible: boolean;
  subject: string | null;
  /** Gönderilme saati: "14:05" */
  sentAt: string;
  /** Koçu yoksa soru ortak havuza düşer. */
  pool: boolean;
  eta: QuestionEta | null;
  /** Gösterilebilir tahmini süre (dk); yoksa süre yazılmaz. */
  etaMinutes: number | null;
  /** Soru günün adımını tamamladı (seri). */
  stepDone: boolean;
  onFocus: () => void;
  onClose: () => void;
};

/**
 * Soru gönderilince açılan durum sayfası: sorunun nerede olduğu, ne zaman cevap
 * beklenebileceği ve kazanılanlar. Bekleme süresini bir odak oturumuna çevirmeyi önerir.
 */
export function QuestionSentSheet({ visible, subject, sentAt, pool, eta, etaMinutes, stepDone, onFocus, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const whoLabel = pool ? 'Koçlarımızda' : 'Koçunda';

  let waitLine: React.ReactNode;
  if (pool) {
    waitLine = etaMinutes ? (
      <>
        İlk müsait koç cevaplayacak · genelde <Txt size={13} weight="bold">{etaPhrase(etaMinutes)}</Txt>
      </>
    ) : (
      'İlk müsait koç cevaplayacak'
    );
  } else {
    waitLine = etaMinutes ? (
      <>
        {`${coachDisplayName(eta?.coachName)} genelde `}
        <Txt size={13} weight="bold">
          {etaPhrase(etaMinutes)}
        </Txt>
        {' cevaplıyor'}
      </>
    ) : (
      'Sorun koçunun gelen kutusunda'
    );
  }

  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.root}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Kapat" />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, Space.lg) + Space.sm }]}>
          <View style={styles.grabber} />
          <View style={styles.okBubble}>
            <Ionicons name="checkmark" size={30} color={GreenText} />
          </View>

          <View style={styles.headText}>
            <Txt size={24} lineHeight={30} weight="black" letterSpacing={-0.4} center>
              {pool ? 'Sorun koçlarımıza gitti' : 'Sorun koçuna gitti'}
            </Txt>
            {subject ? (
              <Txt size={14} lineHeight={20} weight="medium" color={Palette.textDim} center>
                {subject}
              </Txt>
            ) : null}
          </View>

          <View style={styles.timeline} accessibilityLabel="Sorunun durumu">
            <View style={styles.step}>
              <View style={styles.rail}>
                <View style={[styles.node, styles.nodeDone]}>
                  <Ionicons name="checkmark" size={13} color="#FFFFFF" />
                </View>
                <View style={[styles.line, styles.lineDone]} />
              </View>
              <View style={[styles.stepText, styles.stepTextGap]}>
                <Txt size={15} lineHeight={22} weight="bold">
                  Gönderildi
                </Txt>
                <Txt size={13} lineHeight={18} weight="medium" color={Palette.textDim}>
                  {`Bugün ${sentAt}`}
                </Txt>
              </View>
            </View>

            <View style={styles.step}>
              <View style={styles.rail}>
                <View style={styles.nodeCurrentGlow}>
                  <View style={[styles.node, styles.nodeCurrent]} />
                </View>
                <View style={styles.line} />
              </View>
              <View style={[styles.stepText, styles.stepTextGap]}>
                <Txt size={15} lineHeight={22} weight="bold">
                  {whoLabel}
                </Txt>
                <Txt size={13} lineHeight={18} weight="medium" color={Palette.textDim}>
                  {waitLine}
                </Txt>
              </View>
            </View>

            <View style={styles.step}>
              <View style={styles.rail}>
                <View style={[styles.node, styles.nodeTodo]} />
              </View>
              <View style={styles.stepText}>
                <Txt size={15} lineHeight={22} weight="bold" color={Palette.textDim}>
                  Cevaplandı
                </Txt>
                <Txt size={13} lineHeight={18} weight="medium" color={Palette.textDim}>
                  Cevap gelince bildirim göndereceğiz
                </Txt>
              </View>
            </View>
          </View>

          <View style={styles.chips}>
            <View style={[styles.chip, styles.chipWarm]}>
              <Ionicons name="flash" size={13} color={OnboardingPalette.accentShadow} />
              <Txt size={13} weight="bold" color={ChipText}>
                +10 XP
              </Txt>
            </View>
            {stepDone ? (
              <View style={[styles.chip, styles.chipGreen]}>
                <Ionicons name="flame" size={13} color={GreenText} />
                <Txt size={13} weight="bold" color={GreenText}>
                  Bugünün adımı tamam
                </Txt>
              </View>
            ) : null}
          </View>

          <View style={styles.actions}>
            <PressScale onPress={onFocus} scaleTo={0.98} accessibilityLabel="Beklerken 15 dakika odaklan">
              <View style={styles.primaryBtn}>
                <Ionicons name="timer-outline" size={19} color="#FFFFFF" />
                <Txt size={16} weight="bold" color="#FFFFFF">
                  Beklerken 15 dk odaklan
                </Txt>
              </View>
            </PressScale>
            <PressScale onPress={onClose} scaleTo={0.98} accessibilityLabel="Tamam">
              <View style={styles.textBtn}>
                <Txt size={15} weight="bold" color={Palette.focusBg}>
                  Tamam
                </Txt>
              </View>
            </PressScale>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const NODE = 22;

const styles = StyleSheet.create({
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
    gap: 14,
  },
  grabber: {
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#E3DDD8',
  },
  okBubble: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Palette.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headText: {
    alignItems: 'center',
    gap: 2,
  },
  timeline: {
    alignSelf: 'stretch',
    padding: 16,
    borderRadius: 20,
    backgroundColor: Palette.bg,
  },
  step: {
    flexDirection: 'row',
    gap: Space.md,
  },
  rail: {
    width: NODE,
    alignItems: 'center',
  },
  node: {
    width: NODE,
    height: NODE,
    borderRadius: NODE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nodeDone: {
    backgroundColor: Palette.green,
  },
  nodeCurrentGlow: {
    width: NODE + 10,
    height: NODE + 10,
    borderRadius: (NODE + 10) / 2,
    margin: -5,
    backgroundColor: 'rgba(244, 119, 50, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nodeCurrent: {
    backgroundColor: Palette.surface,
    borderWidth: 6,
    borderColor: OnboardingPalette.accent,
  },
  nodeTodo: {
    backgroundColor: Palette.surface,
    borderWidth: 2,
    borderColor: '#D9D4CF',
  },
  line: {
    width: 2,
    flex: 1,
    minHeight: 18,
    backgroundColor: '#E3DDD8',
  },
  lineDone: {
    backgroundColor: Palette.green,
  },
  stepText: {
    flex: 1,
    gap: 1,
  },
  stepTextGap: {
    paddingBottom: 14,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Space.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 16,
  },
  chipWarm: {
    backgroundColor: OnboardingPalette.surfaceSelected,
  },
  chipGreen: {
    backgroundColor: Palette.greenSoft,
  },
  actions: {
    alignSelf: 'stretch',
    gap: Space.xs,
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
  textBtn: {
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
