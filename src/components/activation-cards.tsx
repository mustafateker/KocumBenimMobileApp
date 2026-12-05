import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import { DAILY_STEP_MINUTES, firstStepPlan, type DailyStep } from '@/lib/activation';
import { OnboardingPalette, Palette, Space } from '@/theme/tokens';

import { PressScale } from './button';
import { Txt } from './ui';

const ChipText = '#8A3D0F';
const GreenText = '#047857';
const CardBorder = '#ECE6E1';

/**
 * Henüz ilk değeri görmemiş öğrencinin ana sayfadaki ilk kartı: kurulumdaki
 * "ilk adım" ekranını geçtiyse öneri burada kalır.
 */
export function FirstStepCard({
  grade,
  onStartFocus,
  onSendQuestion,
}: {
  grade?: string | null;
  onStartFocus: (minutes: number) => void;
  onSendQuestion: () => void;
}) {
  const plan = firstStepPlan(grade);
  return (
    <View style={styles.firstCard}>
      <View style={styles.firstMetaRow}>
        <View style={styles.firstBadge}>
          <Txt size={11} lineHeight={14} weight="black" letterSpacing={0.7} color={ChipText}>
            İLK ADIMIN
          </Txt>
        </View>
        <Txt size={12} weight="semibold" color={Palette.textDim}>
          {plan.badge}
        </Txt>
      </View>
      <Txt size={19} lineHeight={25} weight="bold">
        İlk odağını başlat
      </Txt>
      <Txt size={14} lineHeight={20} weight="medium" color={Palette.textDim}>
        {`${plan.subject} · ${plan.minutes} dakika. Bitince ilk XP'ni alırsın, serin başlar.`}
      </Txt>
      <View style={styles.firstActions}>
        <PressScale onPress={() => onStartFocus(plan.minutes)} style={styles.flex} scaleTo={0.97}>
          <View style={styles.navyBtn}>
            <Ionicons name="play" size={15} color="#FFFFFF" />
            <Txt size={15} weight="bold" color="#FFFFFF">
              {`${plan.minutes} dk başla`}
            </Txt>
          </View>
        </PressScale>
        <PressScale onPress={onSendQuestion} style={styles.flex} scaleTo={0.97}>
          <View style={styles.outlineBtn}>
            <Ionicons name="camera-outline" size={17} color={Palette.text} />
            <Txt size={15} weight="semibold">
              Soru gönder
            </Txt>
          </View>
        </PressScale>
      </View>
    </View>
  );
}

function headerText(step: DailyStep): { title: string; subtitle: string } {
  if (step.atRisk) {
    return { title: 'Serin tehlikede', subtitle: `${DAILY_STEP_MINUTES} dk yeter · ${step.timeLeft} kaldı` };
  }
  if (step.done) {
    return { title: `${step.streak} günlük serin var`, subtitle: `Yarın bir adım daha at, ${step.streak + 1} güne çıkar` };
  }
  if (step.streak > 0) {
    return { title: `${step.streak} günlük serin var`, subtitle: `Bugün bir adım atarsan ${step.streak + 1} güne çıkar` };
  }
  return { title: 'Serini başlat', subtitle: 'Bugün bir adım at, serin başlasın' };
}

function doneText(step: DailyStep): string {
  const what =
    step.via === 'focus'
      ? `${step.minutes} dk odaklandın`
      : step.via === 'question'
        ? 'Soru gönderdin'
        : 'Bugünkü ödevlerin bitti';
  return `${what} · Serin ${step.streak} gün`;
}

/**
 * Günün tek adımı: 15 dk odak ya da 1 soru seriyi korur (sunucu kuralıyla aynı).
 * Haftalık şerit seriyi, alt bölüm bugünkü adımın durumunu gösterir.
 */
export function DailyStepCard({
  step,
  onStartFocus,
  onSendQuestion,
  onOpenStats,
}: {
  step: DailyStep;
  onStartFocus: (minutes: number) => void;
  onSendQuestion: () => void;
  onOpenStats?: () => void;
}) {
  const { title, subtitle } = headerText(step);
  const progress = Math.min(1, step.minutes / DAILY_STEP_MINUTES);
  const inProgress = !step.done && step.minutes > 0;
  // Seçilebilir en kısa odak 5 dk.
  const startMinutes = inProgress ? Math.max(5, step.remainingMinutes) : DAILY_STEP_MINUTES;

  return (
    <View style={[styles.stepCard, step.atRisk && styles.stepCardRisk]} accessibilityLabel="Bugünün adımı">
      <View style={styles.row}>
        <View style={[styles.flameBubble, step.atRisk && styles.flameBubbleRisk]}>
          <Ionicons name="flame" size={22} color={OnboardingPalette.accent} />
        </View>
        <View style={styles.flex}>
          <Txt size={16} lineHeight={21} weight="bold">
            {title}
          </Txt>
          <Txt size={13} lineHeight={18} weight="medium" color={Palette.textDim}>
            {subtitle}
          </Txt>
        </View>
      </View>

      <View style={styles.week}>
        {step.week.map((day) => (
          <View key={day.key} style={styles.weekDay}>
            <Txt
              size={11}
              weight={day.isToday ? 'black' : 'semibold'}
              color={day.isToday ? Palette.text : Palette.textDim}
              numberOfLines={1}
            >
              {day.label}
            </Txt>
            <View
              style={[
                styles.dayDot,
                day.done ? styles.dayDotDone : day.isToday ? styles.dayDotToday : styles.dayDotEmpty,
              ]}
            >
              {day.done ? <Ionicons name="checkmark" size={15} color="#FFFFFF" /> : null}
            </View>
          </View>
        ))}
      </View>

      <View style={styles.divider} />

      {step.done ? (
        <View style={styles.stepBody}>
          <View style={styles.row}>
            <View style={styles.doneBubble}>
              <Ionicons name="checkmark" size={20} color={GreenText} />
            </View>
            <View style={styles.flex}>
              <Txt size={15} weight="bold">
                Bugünün adımı tamam
              </Txt>
              <Txt size={13} weight="medium" color={Palette.textDim}>
                {doneText(step)}
              </Txt>
            </View>
          </View>
          <View style={[styles.bar, styles.barDone]} />
        </View>
      ) : (
        <>
          <View style={styles.stepBody}>
            <Txt size={11} lineHeight={16} weight="bold" letterSpacing={0.8} color={Palette.textDim}>
              BUGÜNÜN ADIMI
            </Txt>
            <View style={styles.rowBetween}>
              <Txt size={18} lineHeight={24} weight="bold">
                {`${DAILY_STEP_MINUTES} dk odaklan`}
              </Txt>
              <Txt size={13} weight="semibold" color={Palette.textDim}>
                {`${step.minutes} / ${DAILY_STEP_MINUTES} dk`}
              </Txt>
            </View>
            <View
              style={styles.bar}
              accessibilityRole="progressbar"
              accessibilityValue={{ min: 0, max: DAILY_STEP_MINUTES, now: Math.min(step.minutes, DAILY_STEP_MINUTES) }}
            >
              <View style={[styles.barFill, { width: `${progress * 100}%` }]} />
            </View>
          </View>
          <View style={styles.stepActions}>
            <PressScale onPress={() => onStartFocus(startMinutes)} scaleTo={0.98}>
              <View style={[styles.navyBtn, styles.navyBtnTall]}>
                <Ionicons name="play" size={15} color="#FFFFFF" />
                <Txt size={15} weight="bold" color="#FFFFFF">
                  {inProgress ? `Devam et · ${startMinutes} dk` : `${DAILY_STEP_MINUTES} dk başla`}
                </Txt>
              </View>
            </PressScale>
            <PressScale onPress={onSendQuestion} scaleTo={0.98}>
              <View style={styles.textBtn}>
                <Txt size={14} weight="bold" color={Palette.focusBg}>
                  ya da 1 soru gönder
                </Txt>
              </View>
            </PressScale>
          </View>
        </>
      )}

      {onOpenStats ? (
        <View style={styles.statsLinkRow}>
          <PressScale onPress={onOpenStats} scaleTo={0.96} hitSlop={8} accessibilityLabel="İstatistiklerimi gör">
            <View style={styles.statsLink}>
              <Txt size={12} lineHeight={16} weight="semibold" color={Palette.textDim}>
                İstatistiklerimi gör
              </Txt>
              <Ionicons name="chevron-forward" size={13} color={Palette.textDim} />
            </View>
          </PressScale>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.sm,
  },
  firstCard: {
    backgroundColor: Palette.surface,
    borderWidth: 1.5,
    borderColor: Palette.gold,
    borderRadius: 24,
    padding: 18,
    gap: 10,
    shadowColor: OnboardingPalette.accent,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 28,
    elevation: 3,
  },
  firstMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  firstBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    backgroundColor: OnboardingPalette.surfaceSelected,
  },
  firstActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: Space.xs,
  },
  navyBtn: {
    height: 48,
    borderRadius: 24,
    backgroundColor: Palette.focusBg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Space.sm,
  },
  navyBtnTall: {
    height: 50,
    borderRadius: 25,
  },
  outlineBtn: {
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
  stepCard: {
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: CardBorder,
    borderRadius: 24,
    padding: 18,
    gap: 14,
    shadowColor: '#2D2B52',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 24,
    elevation: 2,
  },
  stepCardRisk: {
    backgroundColor: OnboardingPalette.surfaceSelected,
    borderWidth: 1.5,
    borderColor: Palette.gold,
  },
  flameBubble: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: OnboardingPalette.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flameBubbleRisk: {
    backgroundColor: Palette.surface,
  },
  week: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  weekDay: {
    flex: 1,
    alignItems: 'center',
    gap: 5,
  },
  dayDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayDotDone: {
    backgroundColor: OnboardingPalette.accent,
  },
  dayDotToday: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: OnboardingPalette.accent,
    backgroundColor: OnboardingPalette.surfaceSelected,
  },
  dayDotEmpty: {
    backgroundColor: Palette.surfaceHi,
  },
  divider: {
    height: 1,
    backgroundColor: '#F0EBE7',
  },
  stepBody: {
    gap: Space.sm,
  },
  bar: {
    height: 10,
    borderRadius: 5,
    backgroundColor: OnboardingPalette.accentSoft,
    overflow: 'hidden',
  },
  barFill: {
    height: 10,
    borderRadius: 5,
    backgroundColor: OnboardingPalette.accent,
  },
  barDone: {
    backgroundColor: Palette.green,
  },
  doneBubble: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Palette.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepActions: {
    gap: 2,
  },
  statsLinkRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: -4,
  },
  statsLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 2,
  },
});
