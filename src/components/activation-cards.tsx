import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import { fmt, useI18n, type TranslationDict } from '@/i18n';
import { DAILY_STEP_MINUTES, firstStepPlan, type DailyStep } from '@/lib/activation';
import { isNoExamStudent } from '@/lib/student-mode';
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
  const { dict } = useI18n();
  const plan = firstStepPlan(grade);
  const noExam = isNoExamStudent(grade);
  const titleText = noExam ? dict.firstStep.focusSessionTitle : plan.subject;
  return (
    <View style={styles.firstCard}>
      <View style={styles.firstMetaRow}>
        <View style={styles.firstBadge}>
          <Txt size={11} lineHeight={14} weight="black" letterSpacing={0.7} color={ChipText}>
            {dict.home.firstStepBadge}
          </Txt>
        </View>
        <Txt size={12} weight="semibold" color={Palette.textDim}>
          {noExam ? dict.profile.personalFocus : plan.badge}
        </Txt>
      </View>
      <Txt size={19} lineHeight={25} weight="bold">
        {dict.home.firstStepTitle}
      </Txt>
      <Txt size={14} lineHeight={20} weight="medium" color={Palette.textDim}>
        {fmt(dict.home.firstStepDesc, { title: titleText, min: plan.minutes })}
      </Txt>
      <View style={styles.firstActions}>
        <PressScale onPress={() => onStartFocus(plan.minutes)} style={styles.flex} scaleTo={0.97}>
          <View style={styles.navyBtn}>
            <Ionicons name="play" size={15} color="#FFFFFF" />
            <Txt size={15} weight="bold" color="#FFFFFF">
              {fmt(dict.home.startMinBtn, { min: plan.minutes })}
            </Txt>
          </View>
        </PressScale>
        {!noExam ? (
          <PressScale onPress={onSendQuestion} style={styles.flex} scaleTo={0.97}>
            <View style={styles.outlineBtn}>
              <Ionicons name="camera-outline" size={17} color={Palette.text} />
              <Txt size={15} weight="semibold">
                {dict.home.sendQuestionBtn}
              </Txt>
            </View>
          </PressScale>
        ) : null}
      </View>
    </View>
  );
}

function headerText(step: DailyStep, dict: TranslationDict): { title: string; subtitle: string } {
  if (step.atRisk) {
    return {
      title: dict.home.streakRiskTitle,
      subtitle: fmt(dict.home.streakRiskSub, { min: DAILY_STEP_MINUTES, left: step.timeLeft }),
    };
  }
  if (step.done) {
    return {
      title: fmt(dict.home.streakCountTitle, { days: step.streak }),
      subtitle: fmt(dict.home.streakDoneSub, { next: step.streak + 1 }),
    };
  }
  if (step.streak > 0) {
    return {
      title: fmt(dict.home.streakCountTitle, { days: step.streak }),
      subtitle: fmt(dict.home.streakContinueSub, { next: step.streak + 1 }),
    };
  }
  return { title: dict.home.streakStartTitle, subtitle: dict.home.streakStartSub };
}

function doneText(step: DailyStep, dict: TranslationDict): string {
  const what =
    step.via === 'focus'
      ? fmt(dict.home.focusedMinutesDone, { min: step.minutes })
      : step.via === 'question'
        ? dict.home.sendQuestionBtn
        : dict.home.dailyStepDone;
  return `${what} · ${fmt(dict.home.streakDaysSuffix, { days: step.streak })}`;
}

/**
 * Günün tek adımı: 15 dk odak ya da 1 soru seriyi korur (sunucu kuralıyla aynı).
 * Haftalık şerit seriyi, alt bölüm bugünkü adımın durumunu gösterir.
 */
export function DailyStepCard({
  step,
  noExam = false,
  onStartFocus,
  onSendQuestion,
  onOpenStats,
}: {
  step: DailyStep;
  noExam?: boolean;
  onStartFocus: (minutes: number) => void;
  onSendQuestion: () => void;
  onOpenStats?: () => void;
}) {
  const { dict } = useI18n();
  const { title, subtitle } = headerText(step, dict);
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
                {dict.home.dailyStepDone}
              </Txt>
              <Txt size={13} weight="medium" color={Palette.textDim}>
                {doneText(step, dict)}
              </Txt>
            </View>
          </View>
          <View style={[styles.bar, styles.barDone]} />
        </View>
      ) : (
        <>
          <View style={styles.stepBody}>
            <Txt size={11} lineHeight={16} weight="bold" letterSpacing={0.8} color={Palette.textDim}>
              {dict.home.dailyStepBadge}
            </Txt>
            <View style={styles.rowBetween}>
              <Txt size={18} lineHeight={24} weight="bold">
                {fmt(dict.home.dailyStepFocus, { min: DAILY_STEP_MINUTES })}
              </Txt>
              <Txt size={13} weight="semibold" color={Palette.textDim}>
                {`${step.minutes} / ${DAILY_STEP_MINUTES} ${dict.common.minShort}`}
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
                  {inProgress
                    ? fmt(dict.home.continueBtn, { min: startMinutes })
                    : fmt(dict.home.startMinBtn, { min: DAILY_STEP_MINUTES })}
                </Txt>
              </View>
            </PressScale>
            {!noExam ? (
              <PressScale onPress={onSendQuestion} scaleTo={0.98}>
                <View style={styles.textBtn}>
                  <Txt size={14} weight="bold" color={Palette.focusBg}>
                    {dict.home.orSendQuestion}
                  </Txt>
                </View>
              </PressScale>
            ) : null}
          </View>
        </>
      )}

      {onOpenStats ? (
        <View style={styles.statsLinkRow}>
          <PressScale onPress={onOpenStats} scaleTo={0.96} hitSlop={8} accessibilityLabel={dict.home.seeStats}>
            <View style={styles.statsLink}>
              <Txt size={12} lineHeight={16} weight="semibold" color={Palette.textDim}>
                {dict.home.seeStats}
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
