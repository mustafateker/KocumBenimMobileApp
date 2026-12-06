import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PressScale } from '@/components/button';
import { Txt } from '@/components/ui';
import { CurriculumTopicPicker } from '@/features/onboarding/curriculum-picker';
import { STEP_META, type ProfileQuestionKey } from '@/features/onboarding/data';
import { OnboardingPrimaryButton, StepHeader, StepProgress } from '@/features/onboarding/parts';
import { ProfileAnswerInput } from '@/features/onboarding/profile-answer-input';
import {
  answerDraftFromStudent,
  answerPatch,
  isAnswerKey,
  isAnswerValid,
  isPatchApplied,
  type AnswerDraft,
} from '@/features/onboarding/profile-edit';
import {
  getPendingQuestions,
  getProfileCompletion,
  isProfileQuestionKey,
  loadProfileQuestionContext,
  recordQuestionAnswered,
  recordQuestionSkipped,
  type ProfileQuestionContext,
} from '@/features/onboarding/profile-questions';
import { YksOnboardingPicker } from '@/features/yks/yks-onboarding-picker';
import { getActiveLocale, getDict, useI18n } from '@/i18n';
import { trackEvent } from '@/lib/analytics';
import { patchMe, updateCurriculumProgress } from '@/lib/api';
import { useErrorDialog } from '@/lib/error-dialog';
import { getCurriculumSubjectsForGrade, type CurriculumProgressMap } from '@/lib/maarif-curriculum';
import { useSession } from '@/lib/session';
import type { Student } from '@/lib/types';
import { EMPTY_YKS_PROGRESS, saveYksProgress, type YksProgress } from '@/lib/yks-curriculum';
import { OnboardingPalette, Space } from '@/theme/tokens';

/**
 * Kayıtta sorulmayan profil sorusu — İlk Kurulum ile aynı tasarım, tek soru.
 * `mode=auto`: uygulama açılışında kendiliğinden açılır, cevaplanınca kapanır.
 * `mode=chain`: profildeki "Profilini Tamamla"dan açılır, kalan sorulara sırayla geçer.
 */
export default function ProfileQuestionScreen() {
  const { user, loading } = useSession();

  if (loading) return <View style={styles.root} />;
  if (!user || user.role !== 'student') return <Redirect href="/login" />;

  return <ProfileQuestionContent student={user} />;
}

type Draft = AnswerDraft & {
  yksProgress: YksProgress;
  curriculumProgress: CurriculumProgressMap;
};

type LocalAnswers = Omit<ProfileQuestionContext, 'student'>;

function draftFromContext(ctx: ProfileQuestionContext): Draft {
  return {
    ...answerDraftFromStudent(ctx.student),
    yksProgress: ctx.yksProgress ?? EMPTY_YKS_PROGRESS,
    curriculumProgress: ctx.curriculumProgress,
  };
}

function isDraftValid(step: ProfileQuestionKey, d: Draft): boolean {
  // Konu işaretlemek isteğe bağlı: boş kaydedilirse de bir daha sorulmaz.
  if (step === 'yksTopics' || step === 'currentTopics') return true;
  return isAnswerValid(step, d);
}

/** Yalnızca öğrencinin sınıfındaki derslerde seçilmiş konular. */
function cleanCurriculumProgress(grade: string, progress: CurriculumProgressMap): CurriculumProgressMap {
  const cleaned: CurriculumProgressMap = {};
  for (const subject of getCurriculumSubjectsForGrade(grade)) {
    const topic = progress[subject.name]?.trim();
    if (topic) cleaned[subject.name] = topic;
  }
  return cleaned;
}

function ProfileQuestionContent({ student }: { student: Student }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { dict } = useI18n();
  const { setUser } = useSession();
  const { showError, showMessage } = useErrorDialog();
  const params = useLocalSearchParams<{ step?: string; mode?: string }>();
  const chain = params.mode === 'chain';
  const mode = chain ? 'chain' : 'auto';

  const [local, setLocal] = useState<LocalAnswers | null>(null);
  const [requested, setRequested] = useState<ProfileQuestionKey | null>(() =>
    isProfileQuestionKey(params.step) ? params.step : null
  );
  const [edits, setEdits] = useState<Partial<Draft>>({});
  const [saving, setSaving] = useState(false);
  // Kapanış animasyonunda bir sonraki soru görünmesin diye kapanan soru sabitlenir.
  const [closingStep, setClosingStep] = useState<ProfileQuestionKey | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    loadProfileQuestionContext(student).then((ctx) => {
      if (!active) return;
      setLocal({ curriculumProgress: ctx.curriculumProgress, yksProgress: ctx.yksProgress, state: ctx.state });
    });
    return () => {
      active = false;
    };
  }, [student]);

  const ctx: ProfileQuestionContext | null = local ? { student, ...local } : null;
  const completion = ctx ? getProfileCompletion(ctx) : null;
  const pending = completion?.pending ?? [];
  const resolvedStep =
    requested && pending.includes(requested) ? requested : chain ? (pending[0] ?? null) : null;
  const step = closingStep ?? resolvedStep;
  const draft: Draft | null = ctx ? { ...draftFromContext(ctx), ...edits } : null;
  const valid = Boolean(step && draft && isDraftValid(step, draft));
  const hasNextInChain = chain && pending.some((key) => key !== step);

  const close = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/student');
    }
  }, [router]);

  // Soru bu arada cevaplanmışsa (ör. başka cihazdan) ekran boş kalmasın.
  const nothingToAsk = ctx !== null && step === null;
  useEffect(() => {
    if (nothingToAsk) close();
  }, [nothingToAsk, close]);

  const edit = useCallback(<K extends keyof Draft>(key: K, value: Draft[K]) => {
    setEdits((e) => ({ ...e, [key]: value }));
  }, []);

  const save = async () => {
    if (!ctx || !local || !draft || !step || saving || closingStep || !isDraftValid(step, draft)) return;
    setSaving(true);
    try {
      let nextStudent = student;
      let nextCurriculum = local.curriculumProgress;
      let nextYks = local.yksProgress;
      if (step === 'currentTopics') {
        const cleaned = cleanCurriculumProgress(student.grade ?? '8. Sınıf', draft.curriculumProgress);
        if (Object.keys(cleaned).length > 0) {
          nextCurriculum = await updateCurriculumProgress(cleaned, student.id);
          nextStudent = { ...student, curriculumProgress: nextCurriculum };
        }
      } else if (step === 'yksTopics') {
        await saveYksProgress(draft.yksProgress, student.id);
        nextYks = draft.yksProgress;
      } else {
        const patch = answerPatch(step, draft);
        nextStudent = await patchMe(patch);
        // Sunucu alanı tanımıyorsa (eski sürüm) cevap kaybolur: soru cevaplandı diye işaretlenmez.
        if (!isPatchApplied(patch, nextStudent)) {
          if (isMountedRef.current) setSaving(false);
          const e = getDict(getActiveLocale()).errors;
          showMessage(e.saveFailedTitle, e.serverMessage);
          return;
        }
      }
      // Cihazda da işaretlenir: sunucu cevabı geç yansıtsa bile aynı soru tekrar açılmaz.
      const nextState = await recordQuestionAnswered(student.id, step);
      trackEvent('profile_question_answered', { step, mode });
      if (!isMountedRef.current) return;

      const nextLocal: LocalAnswers = { curriculumProgress: nextCurriculum, yksProgress: nextYks, state: nextState };
      const nextPending = getPendingQuestions({ student: nextStudent, ...nextLocal });
      if (nextStudent !== student) setUser(nextStudent);
      if (chain && nextPending.length > 0) {
        setLocal(nextLocal);
        setEdits({});
        setRequested(nextPending[0]);
        setSaving(false);
        return;
      }
      setClosingStep(step);
      close();
    } catch (err) {
      if (isMountedRef.current) setSaving(false);
      showError(err, { title: 'Cevabın kaydedilemedi', code: 'PROFILE_QUESTION_SAVE' });
    }
  };

  const skip = async () => {
    if (closingStep || saving) return;
    if (step) {
      setClosingStep(step);
      trackEvent('profile_question_skipped', { step, mode });
      await recordQuestionSkipped(student.id, step);
    }
    close();
  };

  if (!ctx || !draft || !step || !completion) {
    return <View style={styles.root} />;
  }

  const baseMeta = STEP_META[step];
  const meta =
    step === 'goal'
      ? { ...baseMeta, title: dict.onboarding.goalTitle, subtitle: dict.onboarding.goalSubtitle }
      : step === 'disciplineMeaning'
        ? { ...baseMeta, title: dict.onboarding.disciplineTitle, subtitle: dict.onboarding.disciplineSubtitle }
        : step === 'commitmentDuration'
          ? { ...baseMeta, title: dict.onboarding.commitmentTitle, subtitle: dict.onboarding.commitmentSubtitle }
          : step === 'motivation'
            ? { ...baseMeta, title: dict.onboarding.motivationTitle, subtitle: dict.onboarding.motivationSubtitle }
            : baseMeta;

  return (
    <View style={styles.root}>
      <View style={[styles.progressWrap, { paddingTop: insets.top + Space.sm }]}>
        <StepProgress
          index={Math.min(completion.done, completion.total - 1)}
          total={completion.total}
          onBack={skip}
          showBack
          backIcon="close"
        />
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
          title={meta.title}
          subtitle={meta.subtitle}
          mood={meta.mood}
          hero={meta.hero}
        />

        <View style={styles.body}>
          {step === 'yksTopics' ? (
            <YksOnboardingPicker value={draft.yksProgress} onChange={(v) => edit('yksProgress', v)} />
          ) : null}

          {step === 'currentTopics' ? (
            <CurriculumTopicPicker
              grade={student.grade || '8. Sınıf'}
              value={draft.curriculumProgress}
              onChange={(v) => edit('curriculumProgress', v)}
              color={meta.color}
            />
          ) : null}

          {isAnswerKey(step) ? (
            <ProfileAnswerInput key={step} step={step} draft={draft} onChange={(patch) => setEdits((e) => ({ ...e, ...patch }))} color={meta.color} />
          ) : null}
        </View>
      </KeyboardAwareScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + Space.md }]}>
        <OnboardingPrimaryButton
          label={saving ? dict.common.saving : hasNextInChain ? dict.onboarding.saveAndContinue : dict.common.save}
          disabled={!valid || saving}
          onPress={save}
        />
        <PressScale onPress={skip} hitSlop={8} style={styles.laterBtn}>
          <Txt variant="smallStrong" color={OnboardingPalette.textDim} center>
            {dict.onboarding.notNowBtn}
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
  progressWrap: {
    paddingHorizontal: Space.lg,
    paddingBottom: Space.sm,
  },
  content: {
    paddingHorizontal: Space.lg,
    paddingTop: Space.md,
    gap: Space.lg,
  },
  body: {
    gap: Space.md,
  },
  footer: {
    paddingHorizontal: Space.lg,
    paddingTop: Space.md,
    gap: Space.sm,
    borderTopWidth: 1,
    borderTopColor: OnboardingPalette.border,
    backgroundColor: OnboardingPalette.bg,
  },
  laterBtn: {
    alignSelf: 'center',
    paddingVertical: 6,
    paddingHorizontal: Space.md,
  },
});
