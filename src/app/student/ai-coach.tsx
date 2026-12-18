import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  FlatList,
  Keyboard,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { KeyboardStickyView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PressScale } from '@/components/button';
import { MenuButton, NotificationBell } from '@/components/header-actions';
import { RaccoonIcon } from '@/components/raccoon-icon';
import { RewardChoiceModal } from '@/components/reward-choice-modal';
import { ScreenBackground, ScreenHeader } from '@/components/screen';
import { Card, Txt } from '@/components/ui';
import { coachBrandName, fmt, useI18n } from '@/i18n';
import { isRewardedAdReady, preloadRewardedAd, showRewardedAd } from '@/lib/ads';
import {
  executeAiStudyPlan,
  isStudyPlanRequest,
  startOrAdvancePlanner,
  type PlannerDraftState,
} from '@/lib/ai-study-planner';
import { getAiCoachContext, sendAiCoachMessage } from '@/lib/api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { markAiCoachUsed, triggerPlayReviewOnHappyMoment, triggerPlayReviewOnLeaveAiCoach } from '@/lib/play-review';
import { useStudent } from '@/lib/session';
import { gradeDisplayLabel, isNoExamStudent } from '@/lib/student-mode';
import {
  addDaysToKey,
  describePlanItemSessions,
  formatPlanDate,
  planItemTitle,
  toDateKey,
} from '@/lib/study-plan';
import { useSubscription } from '@/lib/subscription';
import type { AiChatMessage, AiCoachContext } from '@/lib/types';
import {
  FREE_DAILY_AI_LIMIT,
  MAX_DAILY_AI_REWARDED_ADS,
  REWARDED_AD_AI_BONUS,
  canUseAi,
  consumeAiQuota,
  getAiQuotaStatus,
  grantAiBonusFromAd,
} from '@/lib/usage-limits';
import { Accent, Border, DetailAccent, Font, OnColor, Palette, Radius, Space, pillRadius } from '@/theme/tokens';

const LOOKS_TURKISH_RE =
  /[çğıöşüÇĞİÖŞÜ]|\b(Merhaba|çalışma|soru|hedefin|günlük|dakika|ödev|oturum|sınıf|konu)\b/i;

const QUICK_QUESTIONS = [
  {
    id: 'analysis',
    label: 'Soru analizlerim',
    prompt: 'Çözdüğüm sorulara göre doğru ve yanlış analizlerim nasıl?',
  },
  {
    id: 'topics',
    label: 'Hangi konulara çalışmam lazım?',
    prompt: 'Eksiklerime ve sınıfıma göre öncelikle hangi konulara çalışmam lazım?',
  },
  {
    id: 'study-plan',
    label: '2 günlük çalışma planı oluştur',
    prompt: 'Çalışma Planım için bana önümüzdeki günlere oturumlar halinde çalışma planı oluşturur musun?',
  },
  {
    id: 'time',
    label: 'Çalışma süremi değerlendir',
    prompt: 'Günlük çalışma hedefim ve son günlerdeki çalışma sürem nasıl?',
  },
  {
    id: 'plan',
    label: 'Günlük çalışma planım',
    prompt: 'Bugün derslerimi ve zamanımı nasıl planlamalıyım?',
  },
];

export default function AiCoachScreen() {
  const router = useRouter();
  const student = useStudent();
  const { locale, dict } = useI18n();
  const brand = coachBrandName(locale);
  const noExam = isNoExamStudent(student.grade);
  const insets = useSafeAreaInsets();
  const listRef = useRef<FlatList<AiChatMessage>>(null);
  const { isPro, presentPaywall, openProOffer, verifyIsPro } = useSubscription();

  /** Gunluk Koçum hakki bitti: dogrudan magaza paywall ekranini ac. */
  const offerProForAi = useCallback(async () => {
    return openProOffer('ai_quota');
  }, [openProOffer]);

  const [context, setContext] = useState<AiCoachContext | null>(null);
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [plannerState, setPlannerState] = useState<PlannerDraftState | null>(null);
  const [quotaDialogOpen, setQuotaDialogOpen] = useState(false);
  const [remainingAi, setRemainingAi] = useState<number>(isPro ? Infinity : FREE_DAILY_AI_LIMIT);
  const [remainingAdUnlocks, setRemainingAdUnlocks] = useState<number>(MAX_DAILY_AI_REWARDED_ADS);
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);
  const [adLoading, setAdLoading] = useState(false);
  const [adNotice, setAdNotice] = useState<string | null>(null);

  const updateQuota = useCallback(async () => {
    const status = await getAiQuotaStatus(isPro);
    setRemainingAi(status.remaining);
    setRemainingAdUnlocks(status.remainingAdUnlocks);
  }, [isPro]);

  useFocusEffect(
    useCallback(() => {
      void updateQuota();
      preloadRewardedAd(isPro);
    }, [updateQuota, isPro])
  );

  const loadContext = useCallback(async () => {
    const firstName = (student.nickname || (student.name || '').split(' ')[0] || '').trim();
    const localizedGreeting = fmt(dict.coach.fallbackGreeting, { name: firstName });
    try {
      const ctx = await getAiCoachContext();
      setContext(ctx);
      const greetingText =
        locale !== 'tr' && (!ctx.greeting || LOOKS_TURKISH_RE.test(ctx.greeting))
          ? localizedGreeting
          : ctx.greeting || localizedGreeting;

      setMessages((prev) => {
        if (prev.length > 1 || (prev.length === 1 && !prev[0].id.startsWith('init-greeting'))) {
          return prev;
        }
        return [
          {
            id: 'init-greeting',
            role: 'raccoon',
            text: greetingText,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ];
      });
    } catch {
      setMessages((prev) => {
        if (prev.length > 0 && !prev[0].id.startsWith('init-greeting')) return prev;
        return [
          {
            id: 'init-greeting-fallback',
            role: 'raccoon',
            text: localizedGreeting,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ];
      });
    }
  }, [student.name, student.nickname, dict, locale]);

  useFocusEffect(
    useCallback(() => {
      loadContext();
      return () => {
        // Kullanıcı Koçum ekranında etkileşime geçtikten sonra başka bir ekrana ilk geçtiğinde
        // değerlendirme popup'ını tetikler.
        triggerPlayReviewOnLeaveAiCoach();
      };
    }, [loadContext])
  );

  const handleSend = useCallback(
    async (textToSend?: string, overridePro = false) => {
      const trimmed = (textToSend ?? input).trim();
      if (!trimmed || sending) return;

      const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const userMsg: AiChatMessage = {
        id: `user-${Date.now()}`,
        role: 'student',
        text: trimmed,
        timestamp: nowTime,
      };

      // Etkileşimli Çalışma Planım sihirbazı: her ücretsiz öğrenciye ilk değer ("Aha!")
      // anı için 1 kez ücretsiz 2 günlük kişisel başlangıç planı hakkı verilir;
      // sonraki planlarda veya 7 günlük tam planda Koçum Pro Paywall açılır.
      const enteringPlanner = plannerState !== null || isStudyPlanRequest(trimmed);
      let effectivePro = isPro || overridePro;
      let usingFreeStarterPlan = false;
      const freePlanKey = `kocumbenim.freeAiPlanUsed.v1.${student.id}`;
      if (enteringPlanner && !effectivePro) {
        effectivePro = await verifyIsPro();
      }
      if (enteringPlanner && !effectivePro) {
        const alreadyUsed = (await AsyncStorage.getItem(freePlanKey).catch(() => null)) === '1';
        if (!alreadyUsed) {
          usingFreeStarterPlan = true;
        } else {
          Keyboard.dismiss();
          setPlannerState(null);
          setMessages((prev) => [
            ...prev,
            userMsg,
            {
              id: `raccoon-${Date.now() + 1}`,
              role: 'raccoon',
              text: dict.misc.autoPlanProReply,
              timestamp: nowTime,
            },
          ]);
          if (!textToSend) setInput('');
          setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
          const upgraded = await presentPaywall('ai_auto_plan');
          if (!upgraded) return;
          setRemainingAi(Infinity);
          effectivePro = true;
        }
      }

      let readyPlanParams: {
        days: number;
        dailyMinutes: number;
        focusSubjects: string[];
        preferredKinds: import('@/lib/study-plan').PlanKind[];
        note?: string;
      } | null = null;

      if (enteringPlanner) {
        const topWeakItem = context?.weakTopics?.[0]
          ? { subject: context.weakTopics[0].subject, topic: context.weakTopics[0].topic }
          : null;
        const stepResult = startOrAdvancePlanner(
          trimmed,
          plannerState,
          student,
          context?.student?.targetMinutes,
          topWeakItem
        );
        if (stepResult.status === 'cancelled') {
          setPlannerState(null);
          setMessages((prev) => [
            ...prev,
            userMsg,
            {
              id: `raccoon-${Date.now() + 1}`,
              role: 'raccoon',
              text: stepResult.replyText,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            },
          ]);
          if (!textToSend) setInput('');
          setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
          return;
        }
        if (stepResult.status === 'question') {
          if (Platform.OS !== 'web') {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          }
          setPlannerState(stepResult.nextState);
          setMessages((prev) => [
            ...prev,
            userMsg,
            {
              id: `raccoon-${Date.now() + 1}`,
              role: 'raccoon',
              text: stepResult.questionText,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              quickOptions: stepResult.quickOptions,
            },
          ]);
          if (!textToSend) setInput('');
          setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
          return;
        }
        readyPlanParams = stepResult.params;
      }

      const allowed = await canUseAi(effectivePro);
      if (!allowed) {
        const freshPro = await verifyIsPro();
        if (freshPro) {
          setRemainingAi(Infinity);
          effectivePro = true;
        }
      }
      if (!effectivePro && !(await canUseAi(false))) {
        Keyboard.dismiss();
        const status = await getAiQuotaStatus(false);
        setRemainingAi(status.remaining);
        setRemainingAdUnlocks(status.remainingAdUnlocks);

        // Gunluk reklam hakki bittiyse dogrudan Pro paywall ac; degilse 1 reklam = +1 prompt secimi goster
        if (status.remainingAdUnlocks <= 0) {
          preloadRewardedAd(false);
          const upgraded = await offerProForAi();
          if (!upgraded) return;
          setRemainingAi(Infinity);
          effectivePro = true;
        } else {
          if (!isRewardedAdReady()) preloadRewardedAd(false);
          setPendingPrompt(trimmed);
          setAdNotice(null);
          setQuotaDialogOpen(true);
          return;
        }
      }

      if (Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { });
      }

      const consumed = await consumeAiQuota(effectivePro);
      if (!consumed.success) {
        const status = await getAiQuotaStatus(false);
        setRemainingAi(status.remaining);
        setRemainingAdUnlocks(status.remainingAdUnlocks);
        if (status.remainingAdUnlocks <= 0) {
          preloadRewardedAd(false);
          await offerProForAi();
          return;
        }
        if (!isRewardedAdReady()) preloadRewardedAd(false);
        setPendingPrompt(trimmed);
        setAdNotice(null);
        setQuotaDialogOpen(true);
        return;
      }
      setRemainingAi(consumed.remaining);
      setPendingPrompt(null);
      void markAiCoachUsed();

      const updatedHistory = [...messages, userMsg];
      setMessages(updatedHistory);
      if (!textToSend) {
        setInput('');
      }
      setSending(true);

      setTimeout(() => {
        listRef.current?.scrollToEnd({ animated: true });
      }, 100);

      if (readyPlanParams) {
        setPlannerState(null);
        try {
          const finalParams = usingFreeStarterPlan
            ? { ...readyPlanParams, days: Math.min(readyPlanParams.days, 2) }
            : readyPlanParams;
          const planRes = await executeAiStudyPlan(student, finalParams);
          if (usingFreeStarterPlan) {
            await AsyncStorage.setItem(freePlanKey, '1').catch(() => {});
          }
          const raccoonMsg: AiChatMessage = {
            id: `raccoon-${Date.now()}`,
            role: 'raccoon',
            text: planRes.summary,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            createdPlanItems: planRes.addedItems,
            geminiUsed: planRes.geminiUsed,
          };
          setMessages((prev) => [...prev, raccoonMsg]);
          void triggerPlayReviewOnHappyMoment();
          loadContext();
        } catch {
          setMessages((prev) => [
            ...prev,
            {
              id: `raccoon-${Date.now()}`,
              role: 'raccoon',
              text: dict.coach.planErrorReply,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              geminiUsed: false,
            },
          ]);
        } finally {
          setSending(false);
          setTimeout(() => {
            listRef.current?.scrollToEnd({ animated: true });
          }, 120);
        }
        return;
      }

      try {
        const historyPayload = updatedHistory
          .slice(-6)
          .map((m) => ({ role: m.role === 'student' ? 'user' : 'model', text: m.text }));

        const res = await sendAiCoachMessage(trimmed, historyPayload);

        const raccoonMsg: AiChatMessage = {
          id: `raccoon-${Date.now()}`,
          role: 'raccoon',
          text: res.reply,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          geminiUsed: res.geminiUsed,
        };

        setMessages((prev) => [...prev, raccoonMsg]);
      } catch {
        let fallbackReply = '';
        if (locale !== 'tr') {
          fallbackReply = dict.errors.networkMessage;
        } else {
          const lower = trimmed.toLowerCase();
          const grade = context?.student?.grade ?? student.grade ?? '8. Sınıf';
          const name = student.nickname ?? student.name.split(' ')[0];
          const target = context?.student?.targetMinutes ?? 60;
          const todayMin = context?.studyStats?.todayMinutes ?? 0;
          const yesterdayMin = context?.studyStats?.yesterdayMinutes ?? 0;
          const topWeak = context?.weakTopics?.[0];

          if (lower.includes('analiz') || lower.includes('doğru') || lower.includes('yanlış')) {
            if (topWeak) {
              fallbackReply = `Kayıtlı soru çözümlerine göre ${topWeak.subject} dersi ${topWeak.topic} konusunda %${topWeak.accuracyRate} başarı oranın ve ${topWeak.wrongCount} yanlışın bulunuyor. Bu konudaki yanlışlarını azaltmak için önce konu tekrarı yapıp ardından 20 soruluk test çözmeni öneririm.`;
            } else {
              fallbackReply = `${name}, çözdüğün görevlerdeki doğru ve yanlış dağılımın dengeli görünüyor. Görevlerim sekmesinden soru görevlerini tamamladıkça konu bazlı detaylı analizlerin burada güncellenir.`;
            }
          } else if (lower.includes('hangi konu') || lower.includes('konulara çalış')) {
            if (topWeak) {
              fallbackReply = `Öncelikle yanlış sayının yüksek olduğu ${topWeak.subject} - ${topWeak.topic} konusuna çalışmalısın. 15 dakikalık konu tekrarının ardından 20 soru çözerek bu konuyu pekiştirebilirsin.`;
            } else {
              fallbackReply = `${grade} müfredatında eksik kalan konun bulunmuyor. Günlük çalışma rutinine göre sıradaki üniteden konu tekrarı ve 20 soruluk pratik yapabilirsin.`;
            }
          } else if (lower.includes('ödev') || lower.includes('görev')) {
            fallbackReply = `${grade} seviyene uygun çalışma önerin hazır. Sunucu bağlantısı kurulduğunda görevlerin panona otomatik eklenecektir. Şimdilik ana ekrandan 25 dakikalık bir odak oturumu başlatabilirsin.`;
          } else if (lower.includes('süre') || lower.includes('dakika') || lower.includes('değerlendir')) {
            fallbackReply = `Günlük adaptif çalışma hedefin ${target} dakika. Dün ${yesterdayMin} dakika, bugün ise şu ana kadar ${todayMin} dakika çalıştın. Kalan süreni 25 dakikalık odak oturumlarıyla tamamlayabilirsin.`;
          } else {
            fallbackReply = `${name}, ${grade} hedeflerin doğrultusunda bugün ${target} dakikalık çalışma planın bulunuyor. Soru analizlerini, çalışman gereken konuları veya günlük planını aşağıdaki kısa sorulardan seçerek inceleyebilirsin.`;
          }
        }

        const fallbackMsg: AiChatMessage = {
          id: `raccoon-${Date.now()}`,
          role: 'raccoon',
          text: fallbackReply,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          geminiUsed: false,
        };

        setMessages((prev) => [...prev, fallbackMsg]);
      } finally {
        setSending(false);
        setTimeout(() => {
          listRef.current?.scrollToEnd({ animated: true });
        }, 120);
      }
    },
    [
      context,
      input,
      loadContext,
      messages,
      plannerState,
      sending,
      student,
      isPro,
      offerProForAi,
      presentPaywall,
      verifyIsPro,
      dict,
      locale,
    ]
  );

  const handleWatchAdForAi = useCallback(async () => {
    if (adLoading) return;
    setAdLoading(true);
    setAdNotice(null);
    Keyboard.dismiss();
    // iOS'ta acik <Modal> uzerine GADRewardedAd sunumu UIKit tarafindan engellenebilir
    if (Platform.OS === 'ios') {
      setQuotaDialogOpen(false);
      await new Promise((r) => setTimeout(r, 300));
    }
    const res = await showRewardedAd(isPro);
    setAdLoading(false);

    if (res.rewarded) {
      const status = await grantAiBonusFromAd();
      setRemainingAi(status.remaining);
      setRemainingAdUnlocks(status.remainingAdUnlocks);
      setQuotaDialogOpen(false);
      const queued = pendingPrompt;
      setPendingPrompt(null);
      if (queued) {
        void handleSend(queued);
      }
      return;
    }

    if (res.reason === 'dismissed') {
      setAdNotice(dict.misc.watchFullAdNotice);
      setQuotaDialogOpen(true);
      return;
    }

    // Reklam acilamadiysa hatali popup gostermek yerine Pro teklifine gec
    setQuotaDialogOpen(false);
    if (Platform.OS === 'ios') {
      await new Promise((r) => setTimeout(r, 300));
    }
    const upgraded = await offerProForAi();
    if (upgraded) {
      setRemainingAi(Infinity);
      const queued = pendingPrompt;
      setPendingPrompt(null);
      if (queued) {
        void handleSend(queued, true);
      }
    }
  }, [adLoading, isPro, pendingPrompt, handleSend, offerProForAi, dict.misc.watchFullAdNotice]);

  const handleUpgradeFromQuotaModal = useCallback(async () => {
    setQuotaDialogOpen(false);
    if (Platform.OS === 'ios') {
      await new Promise((r) => setTimeout(r, 300));
    }
    const upgraded = await presentPaywall('ai_choice');
    if (upgraded) {
      setRemainingAi(Infinity);
      const queued = pendingPrompt;
      setPendingPrompt(null);
      if (queued) {
        void handleSend(queued, true);
      }
    }
  }, [presentPaywall, pendingPrompt, handleSend]);

  const displayGrade = context?.student?.grade ?? student.grade ?? '8. Sınıf';
  const targetMinutes = context?.student?.targetMinutes ?? 60;
  const todayMin = context?.studyStats?.todayMinutes ?? 0;
  const yesterdayMin = context?.studyStats?.yesterdayMinutes ?? 0;
  const firstProgressedTopic =
    student.curriculumProgress && typeof student.curriculumProgress === 'object'
      ? Object.values(student.curriculumProgress).find((v) => typeof v === 'string' && v.trim().length > 0)
      : undefined;
  const recTopicTitle = context?.dailyRecommendations?.[0]?.topic;
  const rawTopic = context?.weakTopics?.[0]?.topic ?? recTopicTitle ?? firstProgressedTopic;
  const focusPurposeDisplay = gradeDisplayLabel(student.grade, student.goal) ?? dict.profile.personalFocus;
  const topWeak =
    noExam || (locale !== 'tr' && (!rawTopic || LOOKS_TURKISH_RE.test(rawTopic)))
      ? locale !== 'tr' && LOOKS_TURKISH_RE.test(focusPurposeDisplay)
        ? dict.profile.personalFocus
        : focusPurposeDisplay
      : (rawTopic ?? 'Dengeli');
  const localizedFocusQuickQuestions = [
    {
      id: 'study-plan',
      label: dict.coach.planPromptLabelFocus,
      prompt: dict.coach.planPromptValueFocus,
    },
    {
      id: 'time',
      label: dict.coach.quickTimeLabel,
      prompt: dict.coach.quickTimePrompt,
    },
    {
      id: 'today',
      label: dict.coach.quickTodayLabel,
      prompt: dict.coach.quickTodayPrompt,
    },
  ];
  const backendPromptsUsable =
    context?.suggestedPrompts &&
    context.suggestedPrompts.length > 0 &&
    (locale === 'tr' || !context.suggestedPrompts.some((p) => LOOKS_TURKISH_RE.test(p.label)));
  const rawQuickQuestions = backendPromptsUsable
    ? context.suggestedPrompts!
    : noExam || locale !== 'tr'
      ? localizedFocusQuickQuestions
      : QUICK_QUESTIONS;
  const quickQuestions = rawQuickQuestions.map((q) =>
    q.id === 'task'
      ? {
          id: 'study-plan',
          label: noExam || locale !== 'tr' ? dict.coach.planPromptLabelFocus : '2 günlük çalışma planı oluştur',
          prompt:
            noExam || locale !== 'tr'
              ? dict.coach.planPromptValueFocus
              : 'Çalışma Planım için bana önümüzdeki günlere oturumlar halinde çalışma planı oluşturur musun?',
        }
      : q
  );

  return (
    <ScreenBackground>
      <View style={[styles.container, { paddingTop: insets.top + Space.md }]}>
        <View style={styles.headerPad}>
          <ScreenHeader
            title={brand}
            subtitle={
              // Sınava hazırlanmayan kullanıcıda veya Türkçe dışındaki dillerde TR sınıf etiketi gösterilmez.
              noExam || locale !== 'tr'
                ? dict.coach.subtitleFocus
                : fmt(dict.coach.subtitleExam, { grade: displayGrade })
            }
            left={<MenuButton />}
            right={<NotificationBell />}
          />

          <View style={styles.quotaRow}>
            <PressScale
              onPress={() => {
                if (isPro) return;
                if (remainingAi <= 0 && remainingAdUnlocks > 0 && isRewardedAdReady()) {
                  setAdNotice(null);
                  setQuotaDialogOpen(true);
                } else {
                  void presentPaywall('ai_badge');
                }
              }}
              scaleTo={0.97}
            >
              <View style={isPro ? styles.quotaProBadge : styles.quotaFreeBadge}>
                <Ionicons
                  name={isPro ? 'sparkles' : remainingAi > 0 ? 'hourglass-outline' : 'diamond-outline'}
                  size={12}
                  color={isPro ? Accent : Palette.gold}
                />
                <Txt variant="tiny" color={isPro ? Accent : Palette.gold} style={styles.quotaBadgeText}>
                  {isPro
                    ? dict.coach.unlimitedBadge
                    : remainingAi > 0
                      ? dict.coach.remainingBadge.replace('{n}', String(remainingAi))
                      : dict.coach.limitReachedBadge}
                </Txt>
              </View>
            </PressScale>
          </View>

          {/* Kişisel Koçluk Durum Kartı */}
          <Card accent={DetailAccent} style={styles.summaryCard}>
            <View style={styles.summaryRow}>
              <RaccoonIcon size={38} />

              <View style={styles.metricCol}>
                <Txt variant="tiny" color={Palette.textFaint}>
                  {dict.coach.dailyGoalLabel}
                </Txt>
                <Txt variant="smallStrong" color={Palette.text}>
                  {targetMinutes} {dict.common.minShort}
                </Txt>
              </View>

              <View style={styles.divider} />

              <View style={styles.metricCol}>
                <Txt variant="tiny" color={Palette.textFaint}>
                  {dict.coach.todayYesterdayLabel}
                </Txt>
                <Txt variant="smallStrong" color={Palette.text}>
                  {todayMin} / {yesterdayMin} {dict.common.minShort}
                </Txt>
              </View>

              <View style={styles.divider} />

              <View style={[styles.metricCol, styles.metricColWide]}>
                <Txt variant="tiny" color={Palette.textFaint}>
                  {noExam ? dict.coach.focusPurposeLabel : dict.coach.priorityTopicLabel}
                </Txt>
                <Txt variant="smallStrong" color={Accent} numberOfLines={1}>
                  {topWeak}
                </Txt>
              </View>
            </View>
          </Card>
        </View>

        {/* Sohbet Akışı */}
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.chatList}
          showsVerticalScrollIndicator={false}
          renderItem={({ item, index }) => (
            <ChatMessageItem
              message={item}
              isLatest={index === messages.length - 1}
              disabled={sending}
              onSelectQuickOption={(val) => void handleSend(val)}
              onGoToTasks={() => router.push('/student/tasks')}
              onGoToStudyPlan={() => router.push('/student/study-plan')}
            />
          )}
          ListFooterComponent={
            sending ? (
              <View style={styles.typingContainer}>
                <RaccoonIcon size={28} />
                <View style={styles.typingBubble}>
                  <Txt variant="small" color={Palette.textDim}>
                    {dict.coach.typing}
                  </Txt>
                </View>
              </View>
            ) : null
          }
        />

        {/* Textbox Üstü Kısa Hazır Sorular + Mesaj Girdi Alanı */}
        <KeyboardStickyView>
          <View style={[styles.bottomArea, { paddingBottom: Math.max(insets.bottom, Space.sm) + 84 }]}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.quickPromptsRow}
            >
              {quickQuestions.map((item) => (
                <PressScale
                  key={item.id}
                  onPress={() => handleSend(item.prompt)}
                  disabled={sending}
                  scaleTo={0.96}
                >
                  <View style={styles.quickPromptChip}>
                    <Txt variant="tiny" color={Palette.text}>
                      {item.label}
                    </Txt>
                  </View>
                </PressScale>
              ))}
            </ScrollView>

            <View style={styles.inputInner}>
              <TextInput
                style={styles.textInput}
                placeholder={
                  plannerState
                    ? dict.coach.placeholderReply
                    : noExam
                      ? dict.coach.placeholderFocus
                      : dict.coach.placeholderExam
                }
                placeholderTextColor={Palette.textFaint}
                value={input}
                onChangeText={setInput}
                multiline
                maxLength={1000}
                returnKeyType="default"
              />
              <PressScale
                onPress={() => handleSend()}
                disabled={!input.trim() || sending}
                scaleTo={0.92}
                style={[styles.sendBtn, (!input.trim() || sending) && styles.sendBtnDisabled]}
              >
                <Ionicons
                  name="arrow-up"
                  size={18}
                  color={input.trim() && !sending ? OnColor : Palette.textFaint}
                />
              </PressScale>
            </View>
          </View>
        </KeyboardStickyView>
      </View>

      <RewardChoiceModal
        visible={quotaDialogOpen}
        icon="sparkles"
        title={dict.coach.quotaModalTitle}
        message={fmt(dict.coach.quotaModalMessage, {
          bonus: REWARDED_AD_AI_BONUS,
          left: remainingAdUnlocks,
          max: MAX_DAILY_AI_REWARDED_ADS,
        })}
        adLabel={fmt(dict.coach.quotaAdBtn, { bonus: REWARDED_AD_AI_BONUS })}
        proLabel={dict.coach.quotaProBtn}
        canWatchAd={remainingAdUnlocks > 0}
        adLoading={adLoading}
        adNotice={adNotice}
        onWatchAd={() => void handleWatchAdForAi()}
        onUpgradePro={() => void handleUpgradeFromQuotaModal()}
        onCancel={() => {
          setQuotaDialogOpen(false);
          setAdNotice(null);
        }}
      />
    </ScreenBackground>
  );
}

function formatDayTag(dateKey: string, todayLabel: string, tomorrowLabel: string): string {
  const today = toDateKey(new Date());
  if (dateKey === today) return todayLabel;
  if (dateKey === addDaysToKey(today, 1)) return tomorrowLabel;
  return formatPlanDate(dateKey);
}

function ChatMessageItem({
  message,
  isLatest,
  disabled,
  onSelectQuickOption,
  onGoToTasks,
  onGoToStudyPlan,
}: {
  message: AiChatMessage;
  isLatest: boolean;
  disabled: boolean;
  onSelectQuickOption: (value: string) => void;
  onGoToTasks: () => void;
  onGoToStudyPlan: () => void;
}) {
  const { locale, dict } = useI18n();
  const brand = coachBrandName(locale);
  const isStudent = message.role === 'student';

  if (isStudent) {
    return (
      <View style={styles.studentMsgContainer}>
        <View style={styles.studentBubble}>
          <Txt variant="body" color={OnColor}>
            {message.text}
          </Txt>
          <Txt variant="tiny" color="rgba(245, 239, 241, 0.7)" style={styles.timeRight}>
            {message.timestamp}
          </Txt>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.raccoonMsgContainer}>
      <RaccoonIcon size={34} style={{ marginTop: 2 }} />

      <View style={styles.raccoonContent}>
        <View style={styles.raccoonBubble}>
          <View style={styles.coachHeader}>
            <Txt variant="tiny" color={Accent}>
              {brand}
            </Txt>
            <Txt variant="tiny" color={Palette.textFaint}>
              {message.timestamp}
            </Txt>
          </View>

          <Txt variant="body" color={Palette.text} style={styles.msgText}>
            {message.text}
          </Txt>

          {message.quickOptions && message.quickOptions.length > 0 && isLatest ? (
            <View style={styles.quickOptionWrap}>
              {message.quickOptions.map((opt) => (
                <PressScale
                  key={opt.label}
                  onPress={() => onSelectQuickOption(opt.value)}
                  disabled={disabled}
                  scaleTo={0.96}
                >
                  <View style={styles.quickOptionChip}>
                    <Txt variant="tiny" color={Accent} style={styles.quickOptionText}>
                      {opt.label}
                    </Txt>
                  </View>
                </PressScale>
              ))}
            </View>
          ) : null}

          {message.createdPlanItems && message.createdPlanItems.length > 0 ? (
            <View style={styles.tasksBox}>
              <View style={styles.tasksBoxHead}>
                <Ionicons name="calendar-outline" size={16} color={Accent} />
                <Txt variant="smallStrong" color={Palette.text}>
                  {dict.coach.addedSessionsTitle}
                </Txt>
              </View>

              {message.createdPlanItems.map((item) => (
                <View key={item.id} style={styles.miniTaskCard}>
                  <View style={styles.planCardTopRow}>
                    <Txt variant="smallStrong" numberOfLines={1} style={{ flex: 1 }}>
                      {planItemTitle(item)}
                    </Txt>
                    <View style={styles.planDayBadge}>
                      <Txt variant="tiny" color={Accent} style={{ fontSize: 10, fontWeight: '700' }}>
                        {formatDayTag(item.date, dict.common.today, dict.common.tomorrow)}
                      </Txt>
                    </View>
                  </View>
                  <Txt variant="tiny" color={Palette.textDim}>
                    {describePlanItemSessions(item)}
                    {item.note ? ` · ${item.note}` : ''}
                  </Txt>
                </View>
              ))}

              <PressScale onPress={onGoToStudyPlan} scaleTo={0.97} style={styles.goToTasksBtn}>
                <Txt variant="tiny" color={Accent}>
                  {dict.coach.openPlanBtn}
                </Txt>
                <Ionicons name="arrow-forward" size={12} color={Accent} />
              </PressScale>
            </View>
          ) : null}

          {message.createdTasks && message.createdTasks.length > 0 ? (
            <View style={styles.tasksBox}>
              <View style={styles.tasksBoxHead}>
                <Ionicons name="checkmark-circle" size={16} color={Accent} />
                <Txt variant="smallStrong" color={Palette.text}>
                  Ödevlerime Eklenen Aktiviteler
                </Txt>
              </View>

              {message.createdTasks.map((t) => {
                const activityType =
                  t.category === 'topic'
                    ? 'Konu Çalışması'
                    : t.category === 'focus'
                      ? `${t.durationMinutes} dk Pomodoro`
                      : `${t.target} Soru Çözümü`;
                return (
                  <View key={t.id} style={styles.miniTaskCard}>
                    <Txt variant="smallStrong" numberOfLines={1}>
                      {t.title}
                    </Txt>
                    <Txt variant="tiny" color={Palette.textDim}>
                      {t.subject} · {activityType} · {t.durationMinutes} dk
                    </Txt>
                  </View>
                );
              })}

              <PressScale onPress={onGoToTasks} scaleTo={0.97} style={styles.goToTasksBtn}>
                <Txt variant="tiny" color={Accent}>
                  Ödevlerim Ekranında Aç
                </Txt>
                <Ionicons name="arrow-forward" size={12} color={Accent} />
              </PressScale>
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerPad: {
    paddingHorizontal: Space.lg,
    gap: Space.sm,
  },
  summaryCard: {
    paddingVertical: Space.sm + 2,
    paddingHorizontal: Space.md,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.sm,
  },
  metricCol: {
    alignItems: 'center',
    gap: 2,
  },
  metricColWide: {
    flex: 1,
    alignItems: 'flex-end',
  },
  divider: {
    width: 1,
    height: 26,
    backgroundColor: Palette.border,
  },
  chatList: {
    paddingHorizontal: Space.lg,
    paddingTop: Space.md,
    paddingBottom: Space.md,
  },
  studentMsgContainer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: Space.md,
  },
  studentBubble: {
    maxWidth: '82%',
    backgroundColor: Accent,
    paddingHorizontal: Space.md,
    paddingVertical: Space.sm + 2,
    borderRadius: Radius.lg,
    borderBottomRightRadius: Radius.sm,
  },
  timeRight: {
    alignSelf: 'flex-end',
    marginTop: 4,
    fontSize: 10,
  },
  raccoonMsgContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Space.sm,
    marginBottom: Space.md,
  },
  raccoonContent: {
    flex: 1,
  },
  raccoonBubble: {
    backgroundColor: Palette.surface,
    borderWidth: Border.thin,
    borderColor: Palette.border,
    borderRadius: Radius.lg,
    borderTopLeftRadius: Radius.sm,
    paddingHorizontal: Space.lg,
    paddingVertical: Space.md,
    gap: 4,
  },
  coachHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  msgText: {
    lineHeight: 22,
  },
  tasksBox: {
    marginTop: Space.xs,
    backgroundColor: Palette.bg,
    borderRadius: Radius.md,
    borderWidth: Border.thin,
    borderColor: Palette.border,
    padding: Space.sm,
    gap: Space.xs,
  },
  tasksBoxHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  miniTaskCard: {
    backgroundColor: Palette.surface,
    padding: Space.sm,
    borderRadius: Radius.sm,
    borderWidth: Border.thin,
    borderColor: Palette.border,
    gap: 2,
  },
  goToTasksBtn: {
    alignSelf: 'flex-end',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  quickOptionWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: Space.xs,
  },
  quickOptionChip: {
    backgroundColor: Accent + '14',
    borderColor: Accent + '45',
    borderWidth: Border.thin,
    borderRadius: pillRadius(24),
    paddingHorizontal: Space.sm + 2,
    paddingVertical: 6,
  },
  quickOptionText: {
    fontWeight: '600',
  },
  planCardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  planDayBadge: {
    backgroundColor: Accent + '18',
    borderRadius: pillRadius(12),
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  typingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.xs,
    marginBottom: Space.md,
  },
  typingBubble: {
    backgroundColor: Palette.surface,
    borderWidth: Border.thin,
    borderColor: Palette.border,
    borderRadius: Radius.lg,
    paddingHorizontal: Space.md,
    paddingVertical: Space.xs + 2,
  },
  bottomArea: {
    backgroundColor: Palette.bg,
    borderTopWidth: Border.thin,
    borderTopColor: Palette.border,
    paddingTop: Space.sm,
    gap: Space.sm,
  },
  quickPromptsRow: {
    paddingHorizontal: Space.lg,
    gap: Space.xs,
  },
  quickPromptChip: {
    backgroundColor: Palette.surface,
    borderColor: Palette.border,
    borderWidth: Border.thin,
    borderRadius: pillRadius(32),
    paddingHorizontal: Space.md,
    paddingVertical: 6,
  },
  inputInner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.surface,
    marginHorizontal: Space.lg,
    borderRadius: pillRadius(44),
    borderWidth: Border.thick,
    borderColor: Palette.border,
    paddingLeft: Space.md,
    paddingRight: Space.xs,
    paddingVertical: 6,
    marginBottom: 4,
  },
  textInput: {
    flex: 1,
    fontFamily: Font.regular,
    fontSize: 15,
    color: Palette.text,
    maxHeight: 88,
    paddingVertical: 6,
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: Space.xs,
  },
  sendBtnDisabled: {
    backgroundColor: Palette.surfaceHi,
  },
  quotaRow: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Space.xs,
  },
  quotaProBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Space.md,
    paddingVertical: 4,
    borderRadius: pillRadius(20),
    backgroundColor: Accent + '18',
    borderWidth: Border.thin,
    borderColor: Accent + '40',
  },
  quotaFreeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Space.md,
    paddingVertical: 4,
    borderRadius: pillRadius(20),
    backgroundColor: Palette.gold + '18',
    borderWidth: Border.thin,
    borderColor: Palette.gold + '40',
  },
  quotaBadgeText: {
    fontWeight: '700',
    fontSize: 11,
  },
});
