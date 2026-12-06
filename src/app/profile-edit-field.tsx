import { Ionicons } from '@expo/vector-icons';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PressScale } from '@/components/button';
import { Txt } from '@/components/ui';
import { DAILY_HOURS, STEP_META } from '@/features/onboarding/data';
import {
  CoachTonePicker,
  GradeGridPicker,
  GridOptionList,
  OnboardingCardShadow,
  OnboardingInput,
  OnboardingPrimaryButton,
  StepHeader,
} from '@/features/onboarding/parts';
import { useI18n } from '@/i18n';
import { ProfileAnswerInput } from '@/features/onboarding/profile-answer-input';
import {
  EDITABLE_FIELD_LABEL,
  editDraftFromStudent,
  editPatch,
  hasEditChanges,
  isAnswerKey,
  isEditableField,
  isEditValid,
  isPatchApplied,
  type EditableField,
  type EditDraft,
} from '@/features/onboarding/profile-edit';
import { trackEvent } from '@/lib/analytics';
import { patchMe } from '@/lib/api';
import { useErrorDialog } from '@/lib/error-dialog';
import { useSession } from '@/lib/session';
import {
  FOCUS_PURPOSE_OPTIONS,
  formatFocusGoal,
  isNoExamStudent,
  parseFocusGoal,
  type CoachTone,
} from '@/lib/student-mode';
import type { Student } from '@/lib/types';
import { OnboardingPalette, Space } from '@/theme/tokens';

/**
 * "Profilimi Düzenle"de tek bir bilginin düzenlendiği ekran: İlk Kurulum ve
 * profil sorularıyla aynı tasarım, mevcut cevap seçili gelir.
 */
export default function ProfileEditFieldScreen() {
  const { user, loading } = useSession();
  const { field } = useLocalSearchParams<{ field?: string }>();

  if (loading) return <View style={styles.root} />;
  if (!user || user.role !== 'student') return <Redirect href="/login" />;
  if (!isEditableField(field)) return <Redirect href="/profile-edit" />;

  return <ProfileEditFieldContent student={user} field={field} />;
}

function ProfileEditFieldContent({ student, field }: { student: Student; field: EditableField }) {
  const router = useRouter();
  const { dict } = useI18n();
  const insets = useSafeAreaInsets();
  const { setUser } = useSession();
  const { showError, showMessage } = useErrorDialog();

  // Ekran açıldığındaki değerler; "Kaydet" değişiklik yoksa istek atmadan kapatır.
  const [initial] = useState<EditDraft>(() => editDraftFromStudent(student));
  const [edits, setEdits] = useState<Partial<EditDraft>>({});
  const [saving, setSaving] = useState(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const draft: EditDraft = { ...initial, ...edits };
  const valid = isEditValid(field, draft);
  const meta = STEP_META[field];
  const gradeChanged = field === 'grade' && draft.grade !== initial.grade;

  const edit = useCallback(<K extends keyof EditDraft>(key: K, value: EditDraft[K]) => {
    setEdits((e) => ({ ...e, [key]: value }));
  }, []);

  const close = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/profile-edit');
    }
  }, [router]);

  const save = async () => {
    if (saving || !isEditValid(field, draft)) return;
    if (!hasEditChanges(field, initial, draft)) {
      close();
      return;
    }
    const patch = editPatch(field, draft);
    setSaving(true);
    try {
      const updated = await patchMe(patch);
      // Sunucu alanı tanımıyorsa (eski sürüm) değişiklik sessizce kaybolmasın.
      if (!isPatchApplied(patch, updated)) {
        if (isMountedRef.current) setSaving(false);
        showMessage(dict.errors.saveFailedTitle, dict.errors.serverMessage);
        return;
      }
      setUser(updated);
      trackEvent('profile_field_edited', { field });
      close();
    } catch (err) {
      if (isMountedRef.current) setSaving(false);
      showError(err, { title: 'Bilgin kaydedilemedi', code: 'PROFILE_EDIT_SAVE' });
    }
  };

  return (
    <View style={styles.root}>
      <View style={[styles.topBar, { paddingTop: insets.top + Space.sm }]}>
        <PressScale onPress={close} scaleTo={0.92} hitSlop={8} accessibilityLabel="Geri">
          <View style={styles.backCircle}>
            <Ionicons name="chevron-back" size={20} color={OnboardingPalette.text} />
          </View>
        </PressScale>
        <Txt variant="bodyStrong" color={OnboardingPalette.text} center numberOfLines={1} style={styles.topTitle}>
          {field === 'name'
            ? dict.profile.fieldName
            : field === 'grade'
              ? dict.profile.fieldMode
              : field === 'goal'
                ? dict.profile.focusPurposeTitle
                : field === 'coachTone'
                  ? dict.profile.coachToneTitle
                  : field === 'dailyHours'
                    ? dict.profile.dailyGoalTitle
                    : field === 'commitmentDuration'
                      ? dict.profile.fieldCommitment
                      : field === 'disciplineMeaning'
                        ? dict.profile.fieldDiscipline
                        : field === 'motivation'
                          ? dict.profile.fieldMotivation
                          : EDITABLE_FIELD_LABEL[field]}
        </Txt>
        <View style={styles.backSpacer} />
      </View>

      <KeyboardAwareScrollView
        style={styles.flex}
        bottomOffset={Space.xl}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Space.xl }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <StepHeader
          color={meta.color}
          title={
            field === 'name'
              ? dict.onboarding.nameTitle
              : field === 'grade'
                ? dict.onboarding.gradeTitle
                : field === 'dailyHours'
                  ? dict.onboarding.dailyHoursTitle
                  : field === 'coachTone'
                    ? dict.onboarding.coachToneTitle
                    : field === 'goal'
                      ? isNoExamStudent(student.grade)
                        ? dict.onboarding.focusPurposeTitle
                        : dict.onboarding.goalTitle
                      : field === 'disciplineMeaning'
                        ? dict.onboarding.disciplineTitle
                        : field === 'commitmentDuration'
                          ? dict.onboarding.commitmentTitle
                          : field === 'motivation'
                            ? dict.onboarding.motivationTitle
                            : meta.title
          }
          subtitle={
            field === 'name'
              ? dict.onboarding.nameSubtitle
              : field === 'grade'
                ? dict.onboarding.gradeSubtitle
                : field === 'dailyHours'
                  ? dict.onboarding.dailyHoursSubtitle
                  : field === 'coachTone'
                    ? dict.onboarding.coachToneSubtitle
                    : field === 'goal'
                      ? isNoExamStudent(student.grade)
                        ? dict.onboarding.focusPurposeSubtitle
                        : dict.onboarding.goalSubtitle
                      : field === 'disciplineMeaning'
                        ? dict.onboarding.disciplineSubtitle
                        : field === 'commitmentDuration'
                          ? dict.onboarding.commitmentSubtitle
                          : field === 'motivation'
                            ? dict.onboarding.motivationSubtitle
                            : meta.subtitle
          }
          mood={meta.mood}
        />

        <View style={styles.body}>
          {field === 'name' ? (
            <>
              <OnboardingInput
                label={dict.onboarding.firstNameLabel}
                value={draft.firstName}
                onChangeText={(v) => edit('firstName', v)}
                placeholder={dict.onboarding.firstNamePlaceholder}
                autoCapitalize="words"
                maxLength={60}
              />
              <OnboardingInput
                label={dict.onboarding.lastNameLabel}
                value={draft.lastName}
                onChangeText={(v) => edit('lastName', v)}
                placeholder={dict.onboarding.lastNamePlaceholder}
                autoCapitalize="words"
                maxLength={60}
              />
            </>
          ) : null}

          {field === 'grade' ? (
            <>
              <GradeGridPicker value={draft.grade} onSelect={(v) => edit('grade', v)} />
              {gradeChanged ? (
                <View style={styles.note}>
                  <Ionicons name="information-circle" size={18} color={OnboardingPalette.accent} />
                  <Txt variant="small" color={OnboardingPalette.textDim} style={styles.flex}>
                    {dict.onboarding.gradeChangedNote}
                  </Txt>
                </View>
              ) : null}
            </>
          ) : null}

          {field === 'dailyHours' ? (
            (() => {
              const dhIdx = DAILY_HOURS.indexOf(draft.dailyHours);
              const displayHour = dhIdx >= 0 ? dict.onboarding.dailyHourOptions[dhIdx] : draft.dailyHours;
              return (
                <GridOptionList
                  options={[...dict.onboarding.dailyHourOptions]}
                  value={displayHour}
                  onSelect={(picked) => {
                    const idx = dict.onboarding.dailyHourOptions.indexOf(picked);
                    edit('dailyHours', idx >= 0 ? DAILY_HOURS[idx] : picked);
                  }}
                />
              );
            })()
          ) : null}

          {field === 'coachTone' ? (
            <CoachTonePicker
              options={[
                {
                  value: 'supportive',
                  label: dict.onboarding.toneSupportiveTitle,
                  description: dict.onboarding.toneSupportiveDesc,
                  icon: 'heart-outline',
                },
                {
                  value: 'disciplined',
                  label: dict.onboarding.toneDisciplinedTitle,
                  description: dict.onboarding.toneDisciplinedDesc,
                  icon: 'flash-outline',
                },
                {
                  value: 'concise',
                  label: dict.onboarding.toneConciseTitle,
                  description: dict.onboarding.toneConciseDesc,
                  icon: 'checkmark-done-outline',
                },
              ]}
              value={draft.coachTone}
              onSelect={(v) => edit('coachTone', v as CoachTone)}
            />
          ) : null}

          {field === 'goal' && isNoExamStudent(student.grade) ? (
            (() => {
              const parsed = parseFocusGoal(draft.goal);
              const pIdx = FOCUS_PURPOSE_OPTIONS.indexOf(parsed.purpose as (typeof FOCUS_PURPOSE_OPTIONS)[number]);
              const displayPurpose = pIdx >= 0 ? dict.onboarding.purposes[pIdx] : parsed.purpose;
              return (
                <>
                  <GridOptionList
                    options={[...dict.onboarding.purposes]}
                    value={displayPurpose}
                    onSelect={(picked) => {
                      const idx = dict.onboarding.purposes.indexOf(picked);
                      const canonical = idx >= 0 ? FOCUS_PURPOSE_OPTIONS[idx] : picked;
                      edit('goal', formatFocusGoal(canonical, parsed.customArea));
                    }}
                  />
                  <OnboardingInput
                    label={dict.onboarding.focusAreaOptionalLabel}
                    value={parsed.customArea}
                    onChangeText={(area) => edit('goal', formatFocusGoal(parsed.purpose || 'Diğer (Kendim Yazayım)', area))}
                    placeholder={dict.onboarding.focusAreaPlaceholder}
                    maxLength={120}
                  />
                </>
              );
            })()
          ) : isAnswerKey(field) ? (
            <ProfileAnswerInput step={field} draft={draft} onChange={(patch) => setEdits((e) => ({ ...e, ...patch }))} color={meta.color} />
          ) : null}
        </View>
      </KeyboardAwareScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + Space.md }]}>
        <OnboardingPrimaryButton
          label={saving ? dict.common.saving : dict.common.save}
          disabled={!valid || saving}
          onPress={save}
        />
        <PressScale onPress={close} hitSlop={8} style={styles.cancelBtn} disabled={saving}>
          <Txt variant="smallStrong" color={OnboardingPalette.textDim} center>
            {dict.common.cancel}
          </Txt>
        </PressScale>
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    paddingHorizontal: Space.lg,
    paddingBottom: Space.sm,
  },
  backCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: OnboardingPalette.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: OnboardingPalette.border,
    ...OnboardingCardShadow,
  },
  backSpacer: {
    width: 40,
    height: 40,
  },
  topTitle: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Space.lg,
    paddingTop: Space.md,
    gap: Space.lg,
  },
  body: {
    gap: Space.md,
  },
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Space.sm,
    padding: Space.md,
    borderRadius: 16,
    backgroundColor: OnboardingPalette.surfaceSelected,
    borderWidth: 1,
    borderColor: OnboardingPalette.accentSoft,
  },
  footer: {
    paddingHorizontal: Space.lg,
    paddingTop: Space.md,
    gap: Space.sm,
    borderTopWidth: 1,
    borderTopColor: OnboardingPalette.border,
    backgroundColor: OnboardingPalette.bg,
  },
  cancelBtn: {
    alignSelf: 'center',
    paddingVertical: 6,
    paddingHorizontal: Space.md,
  },
});
