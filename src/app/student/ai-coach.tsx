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
import { isRewardedAdReady, preloadRewardedAd, showRewardedAd } from '@/lib/ads';
import { getAiCoachContext, sendAiCoachMessage } from '@/lib/api';
import { markAiCoachUsed, triggerPlayReviewOnLeaveAiCoach } from '@/lib/play-review';
import { useStudent } from '@/lib/session';
import { isNoExamStudent } from '@/lib/student-mode';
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
    id: 'task',
    label: 'Bugün bana ödev ata',
    prompt: 'Sınıfıma ve eksik konularıma göre bugün için bana ödev atar mısın?',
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
  const insets = useSafeAreaInsets();
  const listRef = useRef<FlatList<AiChatMessage>>(null);
  const { isPro, presentPaywall, openProOffer } = useSubscription();

  /** Gunluk Koçum hakki bitti: once baglama ozel fayda sayfasi (A/B), sonra paywall. */
  const offerProForAi = useCallback(async () => {
    const status = await getAiQuotaStatus(false);
    return openProOffer('ai_quota', {
      title: status.used > 0 ? `Bugün ${status.used} Koçum mesajını kullandın` : 'Bugünkü Koçum hakların bitti',
      subtitle: "Yarın yeni hakların gelir. Pro ile Koçum'la istediğin kadar konuş.",
      primaryBenefit: 'ai',
      dismissLabel: 'Yarın devam ederim',
    });
  }, [openProOffer]);

  const [context, setContext] = useState<AiCoachContext | null>(null);
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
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
    try {
      const ctx = await getAiCoachContext();
      setContext(ctx);

      setMessages((prev) => {
        if (prev.length > 0) return prev;
        return [
          {
            id: 'init-greeting',
            role: 'raccoon',
            text: ctx.greeting,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ];
      });
    } catch {
      setMessages((prev) => {
        if (prev.length > 0) return prev;
        const name = student.nickname ?? student.name.split(' ')[0];
        // Sınava hazırlanmayan kullanıcıya sınıf adı söylenmez.
        const grade = isNoExamStudent(student.grade) ? null : (student.grade ?? '8. Sınıf');
        return [
          {
            id: 'init-greeting-fallback',
            role: 'raccoon',
            text: `Merhaba ${name}. ${grade ? `${grade} çalışma verilerini` : 'Çalışma verilerini'}, görevlerini ve odak süreni birlikte takip ediyoruz. Aşağıdaki hazır başlıkları seçebilir veya sorununuzu doğrudan yazabilirsin.`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ];
      });
    }
  }, [student.grade, student.name, student.nickname]);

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

      let effectivePro = isPro || overridePro;
      const allowed = await canUseAi(effectivePro);
      if (!allowed) {
        Keyboard.dismiss();
        const status = await getAiQuotaStatus(false);
        setRemainingAi(status.remaining);
        setRemainingAdUnlocks(status.remainingAdUnlocks);

        // Reklam hakki bittiyse veya reklam hazir degilse Pro teklifine gec
        if (status.remainingAdUnlocks <= 0 || !isRewardedAdReady()) {
          preloadRewardedAd(false);
          const upgraded = await offerProForAi();
          if (!upgraded) return;
          setRemainingAi(Infinity);
          effectivePro = true;
        } else {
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
        if (status.remainingAdUnlocks <= 0 || !isRewardedAdReady()) {
          preloadRewardedAd(false);
          await offerProForAi();
          return;
        }
        setPendingPrompt(trimmed);
        setAdNotice(null);
        setQuotaDialogOpen(true);
        return;
      }
      setRemainingAi(consumed.remaining);
      setPendingPrompt(null);
      void markAiCoachUsed();

      const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const userMsg: AiChatMessage = {
        id: `user-${Date.now()}`,
        role: 'student',
        text: trimmed,
        timestamp: nowTime,
      };

      const updatedHistory = [...messages, userMsg];
      setMessages(updatedHistory);
      if (!textToSend) {
        setInput('');
      }
      setSending(true);

      setTimeout(() => {
        listRef.current?.scrollToEnd({ animated: true });
      }, 100);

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
          createdTasks: res.createdTasks,
          geminiUsed: res.geminiUsed,
        };

        setMessages((prev) => [...prev, raccoonMsg]);
        if (res.createdTasks && res.createdTasks.length > 0) {
          loadContext();
          import('expo-notifications')
            .then((Notifications) => {
              Notifications.scheduleNotificationAsync({
                content: {
                  title: 'Koçun Yeni Ödev Atadı',
                  body: `${res.createdTasks?.length ?? 1} yeni ödev panona eklendi.`,
                  data: { type: 'task_assigned' },
                  sound: true,
                },
                trigger: null,
              }).catch(() => { });
            })
            .catch(() => { });
        }
      } catch {
        const lower = trimmed.toLowerCase();
        const grade = context?.student?.grade ?? student.grade ?? '8. Sınıf';
        const name = student.nickname ?? student.name.split(' ')[0];
        const target = context?.student?.targetMinutes ?? 60;
        const todayMin = context?.studyStats?.todayMinutes ?? 0;
        const yesterdayMin = context?.studyStats?.yesterdayMinutes ?? 0;
        const topWeak = context?.weakTopics?.[0];

        let fallbackReply = '';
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
      context?.student?.grade,
      context?.student?.targetMinutes,
      context?.studyStats?.todayMinutes,
      context?.studyStats?.yesterdayMinutes,
      context?.weakTopics,
      input,
      loadContext,
      messages,
      sending,
      student.grade,
      student.name,
      student.nickname,
      isPro,
      offerProForAi,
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
      setAdNotice('Ödül kazanmak için video reklamı sonuna kadar izlemen gerekiyor.');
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
  }, [adLoading, isPro, pendingPrompt, handleSend, offerProForAi]);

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
  const topWeak = context?.weakTopics?.[0]?.topic ?? recTopicTitle ?? firstProgressedTopic ?? 'Dengeli';
  const quickQuestions = context?.suggestedPrompts && context.suggestedPrompts.length > 0 ? context.suggestedPrompts : QUICK_QUESTIONS;

  return (
    <ScreenBackground>
      <View style={[styles.container, { paddingTop: insets.top + Space.md }]}>
        <View style={styles.headerPad}>
          <ScreenHeader
            title="Koçum"
            subtitle={
              // Sınava hazırlanmayan kullanıcıya sınıf adı gösterilmez.
              isNoExamStudent(student.grade) ? 'Kişisel Çalışma Koçun' : `${displayGrade} · Kişisel Çalışma Koçun`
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
                    ? 'Koçum Pro · Sınırsız AI'
                    : remainingAi > 0
                      ? `Kalan AI Mesaj: ${remainingAi} · Pro ile Sınırsız`
                      : 'Günlük AI Limiti Doldu (Yükselt)'}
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
                  Günlük Hedef
                </Txt>
                <Txt variant="smallStrong" color={Palette.text}>
                  {targetMinutes} dk
                </Txt>
              </View>

              <View style={styles.divider} />

              <View style={styles.metricCol}>
                <Txt variant="tiny" color={Palette.textFaint}>
                  Bugün / Dün
                </Txt>
                <Txt variant="smallStrong" color={Palette.text}>
                  {todayMin} / {yesterdayMin} dk
                </Txt>
              </View>

              <View style={styles.divider} />

              <View style={[styles.metricCol, styles.metricColWide]}>
                <Txt variant="tiny" color={Palette.textFaint}>
                  Öncelikli Konu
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
          renderItem={({ item }) => (
            <ChatMessageItem message={item} onGoToTasks={() => router.push('/student/tasks')} />
          )}
          ListFooterComponent={
            sending ? (
              <View style={styles.typingContainer}>
                <RaccoonIcon size={28} />
                <View style={styles.typingBubble}>
                  <Txt variant="small" color={Palette.textDim}>
                    Koçum yanıt hazırlıyor...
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
                placeholder="Koçum'a sor veya ödev iste..."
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
        title="AI Mesaj Hakkın Bitti"
        message={`Kısa bir video reklam izleyerek anında +${REWARDED_AD_AI_BONUS} AI mesaj hakkı kazanabilir (bugün kalan reklam hakkın: ${remainingAdUnlocks}/${MAX_DAILY_AI_REWARDED_ADS}) veya Koçum Pro ile sınırsız sohbet edebilirsin.`}
        adLabel={`Reklam İzle (+${REWARDED_AD_AI_BONUS} Mesaj)`}
        proLabel="Koçum Pro'ya Geç (Sınırsız)"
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

function ChatMessageItem({
  message,
  onGoToTasks,
}: {
  message: AiChatMessage;
  onGoToTasks: () => void;
}) {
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
              Koçum
            </Txt>
            <Txt variant="tiny" color={Palette.textFaint}>
              {message.timestamp}
            </Txt>
          </View>

          <Txt variant="body" color={Palette.text} style={styles.msgText}>
            {message.text}
          </Txt>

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
