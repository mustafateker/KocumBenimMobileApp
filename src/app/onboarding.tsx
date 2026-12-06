import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Txt } from '@/components/ui';
import { getActiveLocale, useI18n } from '@/i18n';
import { completeOnboarding } from '@/lib/api';
import { trackEvent } from '@/lib/analytics';
import { DAILY_HOURS, STEP_META, type StepKey } from '@/features/onboarding/data';
import {
  CoachTonePicker,
  GradeGridPicker,
  GridOptionList,
  OnboardingCardShadow,
  OnboardingInput,
  OnboardingPrimaryButton,
  StepHeader,
  StepProgress,
} from '@/features/onboarding/parts';
import { useErrorDialog } from '@/lib/error-dialog';
import { useSession, useStudent } from '@/lib/session';
import {
  FOCUS_PURPOSE_OPTIONS,
  NO_EXAM_GRADE,
  formatFocusGoal,
  isLikelyInTurkey,
  isNoExamStudent,
  type CoachTone,
} from '@/lib/student-mode';
import {
  OnboardingPalette,
  Space,
} from '@/theme/tokens';

/** Kayıtta yalnızca uygulamanın çalışması için gerekenler sorulur; gerisi profile-questions.ts. */
type FormState = {
  firstName: string;
  lastName: string;
  grade: string;
  focusPurpose: string;
  focusArea: string;
  dailyHours: string;
  coachTone: CoachTone;
};

const EMPTY_FORM: FormState = {
  firstName: '',
  lastName: '',
  grade: '',
  focusPurpose: '',
  focusArea: '',
  dailyHours: '',
  coachTone: 'supportive',
};

/**
 * Kocun panelden actigi veya Apple / Google ile giris yapilan hesapta ad soyad
 * hazir gelebilir; ilk adimda tekrar yazdirmayalim (Apple Guideline 4.0).
 * Kendi e-postasiyla kayit yapan ogrencide `name` e-postanin on kismi oldugu icin onerilmez.
 */
function prefillName(student: {
  name: string;
  surname?: string | null;
  email?: string | null;
  teacherId: number | null;
}): Pick<FormState, 'firstName' | 'lastName'> {
  const rawName = (student.name ?? '').trim();
  const rawSurname = (student.surname ?? '').trim();
  const emailPrefix = (student.email ?? '').split('@')[0]?.trim().toLowerCase() ?? '';

  if (rawSurname) {
    return { firstName: rawName, lastName: rawSurname };
  }

  const isEmailPrefixOnly =
    student.teacherId == null &&
    (!rawName || rawName.toLowerCase() === emailPrefix || rawName.toLowerCase() === 'öğrenci');

  if (isEmailPrefixOnly) {
    return { firstName: '', lastName: '' };
  }

  const parts = rawName.split(/\s+/).filter(Boolean);
  if (parts.length < 2) return { firstName: parts[0] ?? '', lastName: '' };
  return { firstName: parts.slice(0, -1).join(' '), lastName: parts[parts.length - 1] };
}

/** Bu adimlarda icerik ScrollView icinde dikeyde ortalanir. */
const CENTERED_STEPS = new Set<StepKey>(['welcome', 'name']);

function isStepValid(targetStep: StepKey, form: FormState): boolean {
  switch (targetStep) {
    case 'welcome':
      return true;
    case 'name':
      return form.firstName.trim().length > 0 && form.lastName.trim().length > 0;
    case 'grade':
      return form.grade !== '';
    case 'focusPurpose':
      if (form.focusPurpose === 'Diğer (Kendim Yazayım)') {
        return form.focusArea.trim().length > 0;
      }
      return form.focusPurpose !== '';
    case 'dailyHours':
      return form.dailyHours !== '';
    case 'coachTone':
      return Boolean(form.coachTone);
    default:
      return true;
  }
}

/**
 * "Ilk Kurulum" sihirbazi — kayittan hemen sonra yalnizca ad, sinif ve gunluk
 * sureyi sorar; ogrenci uygulamayi bekletmeden gorur. Hedef, meslek, konu durumu
 * gibi sorular uygulama acildikca tek tek gelir (bkz. profile-question.tsx).
 */
export default function Onboarding() {
  const student = useStudent();
  const { dict } = useI18n();
  const { setUser } = useSession();
  const { showError } = useErrorDialog();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const inTurkey = useMemo(() => isLikelyInTurkey(), []);
  const [form, setForm] = useState<FormState>(() => ({
    ...EMPTY_FORM,
    ...prefillName(student),
    grade: inTurkey ? '' : NO_EXAM_GRADE,
  }));
  const [index, setIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const lastNavAtRef = useRef(0);
  const isMountedRef = useRef(true);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const steps = useMemo<StepKey[]>(() => {
    if (!inTurkey) {
      return ['welcome', 'name', 'focusPurpose', 'dailyHours', 'coachTone'];
    }
    if (form.grade && isNoExamStudent(form.grade)) {
      return ['welcome', 'name', 'grade', 'focusPurpose', 'dailyHours', 'coachTone'];
    }
    return ['welcome', 'name', 'grade', 'dailyHours', 'coachTone'];
  }, [inTurkey, form.grade]);
  const step = steps[Math.min(index, steps.length - 1)];
  const isLastStep = index >= steps.length - 1;
  const baseMeta = (step && STEP_META[step]) || STEP_META.welcome;
  const meta = useMemo(() => {
    switch (step) {
      case 'welcome':
        return { ...baseMeta, title: dict.onboarding.welcomeTitle, subtitle: dict.onboarding.welcomeSubtitle };
      case 'name':
        return { ...baseMeta, title: dict.onboarding.nameTitle, subtitle: dict.onboarding.nameSubtitle };
      case 'grade':
        return { ...baseMeta, title: dict.onboarding.gradeTitle, subtitle: dict.onboarding.gradeSubtitle };
      case 'focusPurpose':
        return { ...baseMeta, title: dict.onboarding.focusPurposeTitle, subtitle: dict.onboarding.focusPurposeSubtitle };
      case 'dailyHours':
        return { ...baseMeta, title: dict.onboarding.dailyHoursTitle, subtitle: dict.onboarding.dailyHoursSubtitle };
      case 'coachTone':
        return { ...baseMeta, title: dict.onboarding.coachToneTitle, subtitle: dict.onboarding.coachToneSubtitle };
      default:
        return baseMeta;
    }
  }, [step, baseMeta, dict]);

  const toneCards = useMemo(
    () => [
      {
        value: 'supportive',
        label: dict.onboarding.toneSupportiveTitle,
        description: dict.onboarding.toneSupportiveDesc,
        icon: 'heart-outline' as const,
      },
      {
        value: 'disciplined',
        label: dict.onboarding.toneDisciplinedTitle,
        description: dict.onboarding.toneDisciplinedDesc,
        icon: 'flash-outline' as const,
      },
      {
        value: 'concise',
        label: dict.onboarding.toneConciseTitle,
        description: dict.onboarding.toneConciseDesc,
        icon: 'checkmark-done-outline' as const,
      },
    ],
    [dict]
  );

  const purposeIndex = FOCUS_PURPOSE_OPTIONS.indexOf(form.focusPurpose as (typeof FOCUS_PURPOSE_OPTIONS)[number]);
  const selectedPurposeDisplay =
    purposeIndex >= 0 ? dict.onboarding.purposes[purposeIndex] : form.focusPurpose;

  const set = useCallback(<K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
  }, []);

  const valid = useMemo(() => isStepValid(step, form), [step, form]);

  const finish = useCallback(async () => {
    if (saving) return;

    const missingIdx = steps.findIndex((s) => !isStepValid(s, form));
    if (missingIdx !== -1) {
      setIndex(missingIdx);
      return;
    }

    setSaving(true);
    try {
      const fallbackPrefill = prefillName(student);
      const safeFirstName = (form.firstName.trim() || fallbackPrefill.firstName || student.name || 'Öğrenci').slice(0, 60);
      const safeLastName = (form.lastName.trim() || fallbackPrefill.lastName || student.surname || '-').slice(0, 60);

      const effectiveGrade = (form.grade || (inTurkey ? '8. Sınıf' : NO_EXAM_GRADE)).slice(0, 40);
      const focusGoal = isNoExamStudent(effectiveGrade)
        ? formatFocusGoal(form.focusPurpose, form.focusArea).slice(0, 200)
        : undefined;

      const updated = await completeOnboarding({
        firstName: safeFirstName,
        lastName: safeLastName,
        grade: effectiveGrade,
        dailyHours: (form.dailyHours || DAILY_HOURS[0]).slice(0, 40),
        ...(focusGoal ? { goal: focusGoal } : {}),
        coachTone: form.coachTone,
        locale: getActiveLocale(),
      });
      setUser(updated);
      trackEvent('onboarding_completed', { grade: updated.grade ?? null });
      // Ana sayfaya bırakmak yerine sınıfa göre tek dokunuşluk ilk adım.
      router.replace('/first-step');
    } catch (err) {
      if (isMountedRef.current) {
        setSaving(false);
      }
      showError(err, { title: 'Bilgilerin kaydedilemedi', code: 'ONBOARDING_SAVE' });
    }
  }, [saving, steps, form, inTurkey, student, setUser, router, showError]);

  const next = useCallback(() => {
    const now = Date.now();
    if (now - lastNavAtRef.current < 280) return;
    if (!valid) return;
    lastNavAtRef.current = now;
    if (isLastStep) {
      finish();
      return;
    }
    setIndex((i) => {
      const currentKey = steps[Math.min(i, steps.length - 1)];
      if (!isStepValid(currentKey, form)) return i;
      return Math.min(steps.length - 1, i + 1);
    });
  }, [valid, isLastStep, finish, steps, form]);

  const back = useCallback(() => {
    const now = Date.now();
    if (now - lastNavAtRef.current < 200) return;
    lastNavAtRef.current = now;
    setIndex((i) => Math.max(0, i - 1));
  }, []);

  return (
    <View style={styles.root}>
      <View style={[styles.progressWrap, { paddingTop: insets.top + Space.sm }]}>
        <StepProgress
          index={index}
          total={steps.length}
          onBack={back}
          showBack={index > 0}
        />
      </View>

      <KeyboardAwareScrollView
        style={styles.flex}
        bottomOffset={Space.xl}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + Space.xl },
          CENTERED_STEPS.has(step) && styles.contentCentered,
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <StepHeader
          color={meta.color}
          title={meta.title}
          subtitle={meta.subtitle}
          mood={meta.mood}
          hero={meta.hero}
        />

        <View style={styles.body}>
          {step === 'welcome' ? (
            <View style={styles.welcomeCard}>
              <Txt variant="body" color={OnboardingPalette.textDim} center>
                {dict.onboarding.welcomeBody}
              </Txt>
            </View>
          ) : null}

          {step === 'name' ? (
            <View style={styles.body}>
              <OnboardingInput
                label={dict.onboarding.firstNameLabel}
                value={form.firstName}
                onChangeText={(v) => set('firstName', v)}
                placeholder={dict.onboarding.firstNamePlaceholder}
                autoCapitalize="words"
              />
              <OnboardingInput
                label={dict.onboarding.lastNameLabel}
                value={form.lastName}
                onChangeText={(v) => set('lastName', v)}
                placeholder={dict.onboarding.lastNamePlaceholder}
                autoCapitalize="words"
              />
            </View>
          ) : null}

          {step === 'grade' ? (
            <GradeGridPicker value={form.grade} onSelect={(v) => set('grade', v)} />
          ) : null}

          {step === 'focusPurpose' ? (
            <View style={styles.body}>
              <GridOptionList
                options={[...dict.onboarding.purposes]}
                value={selectedPurposeDisplay}
                onSelect={(picked) => {
                  const idx = dict.onboarding.purposes.indexOf(picked);
                  set('focusPurpose', idx >= 0 ? FOCUS_PURPOSE_OPTIONS[idx] : picked);
                }}
              />
              {form.focusPurpose ? (
                <OnboardingInput
                  label={
                    form.focusPurpose === 'Diğer (Kendim Yazayım)'
                      ? dict.onboarding.focusAreaRequiredLabel
                      : dict.onboarding.focusAreaOptionalLabel
                  }
                  value={form.focusArea}
                  onChangeText={(v) => set('focusArea', v)}
                  placeholder={dict.onboarding.focusAreaPlaceholder}
                  maxLength={120}
                />
              ) : null}
            </View>
          ) : null}

          {step === 'dailyHours' ? (
            (() => {
              const dhIdx = DAILY_HOURS.indexOf(form.dailyHours);
              const selectedHourDisplay =
                dhIdx >= 0 ? dict.onboarding.dailyHourOptions[dhIdx] : form.dailyHours;
              return (
                <GridOptionList
                  options={[...dict.onboarding.dailyHourOptions]}
                  value={selectedHourDisplay}
                  onSelect={(picked) => {
                    const idx = dict.onboarding.dailyHourOptions.indexOf(picked);
                    set('dailyHours', idx >= 0 ? DAILY_HOURS[idx] : picked);
                  }}
                />
              );
            })()
          ) : null}

          {step === 'coachTone' ? (
            <CoachTonePicker
              options={toneCards}
              value={form.coachTone}
              onSelect={(v) => set('coachTone', v as CoachTone)}
            />
          ) : null}
        </View>
      </KeyboardAwareScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + Space.md }]}>
        <OnboardingPrimaryButton
          label={
            saving
              ? dict.common.saving
              : isLastStep
                ? dict.onboarding.startJourney
                : dict.onboarding.nextStep
          }
          disabled={!valid || saving}
          onPress={next}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  root: {
    flex: 1,
    backgroundColor: OnboardingPalette.bg,
  },
  progressWrap: {
    paddingHorizontal: Space.lg,
    paddingBottom: Space.sm,
  },
  content: {
    paddingHorizontal: Space.lg,
    paddingTop: Space.md,
    gap: Space.lg,
  },
  contentCentered: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  body: {
    gap: Space.md,
  },
  welcomeCard: {
    backgroundColor: OnboardingPalette.surface,
    borderRadius: 20,
    padding: Space.lg,
    borderWidth: 1,
    borderColor: OnboardingPalette.border,
    ...OnboardingCardShadow,
  },
  footer: {
    paddingHorizontal: Space.lg,
    paddingTop: Space.md,
    borderTopWidth: 1,
    borderTopColor: OnboardingPalette.border,
    backgroundColor: OnboardingPalette.bg,
  },
});
