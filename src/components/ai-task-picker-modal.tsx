import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { NeonButton, PressScale } from '@/components/button';
import { Txt } from '@/components/ui';
import { buildPlanFormOptions, topicsForSubject } from '@/features/study-plan/plan-options';
import { trackEvent } from '@/lib/analytics';
import type { Student } from '@/lib/types';
import { guessYksAlan, isYksStudent, loadYksProgress, type YksAlan } from '@/lib/yks-curriculum';
import { Accent, Border, Font, OnboardingPalette, Palette, Radius, Space, pillRadius } from '@/theme/tokens';

type Props = {
  visible: boolean;
  student: Student;
  initialSubject?: string | null;
  initialTopic?: string | null;
  submitting?: boolean;
  onClose: () => void;
  onConfirm: (subject: string, topic?: string) => void;
};

/**
 * Yapay zeka ödev atamadan önce öğrenciye "Bugün hangi dersi ve konuyu çalışmak
 * istiyorsun?" diye soran interaktif seçim modalı.
 */
export function AiTaskPickerModal({
  visible,
  student,
  initialSubject,
  initialTopic,
  submitting = false,
  onClose,
  onConfirm,
}: Props) {
  const isYks = isYksStudent(student.grade);
  const [alan, setAlan] = useState<YksAlan>(() => guessYksAlan(student) ?? 'sayisal');
  const [selectedSubject, setSelectedSubject] = useState<string | null>(initialSubject ?? null);
  const [selectedTopic, setSelectedTopic] = useState<string | null>(initialTopic ?? null);
  const [customTopic, setCustomTopic] = useState('');

  useEffect(() => {
    if (!visible || !isYks) return;
    let alive = true;
    loadYksProgress(student.id)
      .then((yks) => {
        if (alive && yks?.alan) setAlan(yks.alan);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [visible, isYks, student.id]);

  const formOptions = useMemo(() => buildPlanFormOptions(student.grade, alan), [student.grade, alan]);
  const allSubjects = useMemo(
    () => formOptions.subjectGroups.flatMap((g) => g.options.map((o) => o.label)),
    [formOptions]
  );

  const [prevVisible, setPrevVisible] = useState(false);
  if (visible && !prevVisible) {
    setPrevVisible(true);
    const matched =
      initialSubject && allSubjects.includes(initialSubject)
        ? initialSubject
        : initialSubject
          ? allSubjects.find((s) => s.toLowerCase().includes(initialSubject.toLowerCase())) ?? allSubjects[0] ?? null
          : allSubjects[0] ?? null;
    setSelectedSubject(matched);
    setSelectedTopic(initialTopic ?? null);
    setCustomTopic('');
  } else if (!visible && prevVisible) {
    setPrevVisible(false);
  }

  const topics = useMemo(
    () => topicsForSubject(formOptions.subjectGroups, selectedSubject),
    [formOptions.subjectGroups, selectedSubject]
  );

  const handleSelectSubject = (subj: string) => {
    setSelectedSubject(subj);
    setSelectedTopic(null);
    setCustomTopic('');
  };

  const handleSubmit = () => {
    if (!selectedSubject || submitting) return;
    const finalTopic = customTopic.trim() || selectedTopic || undefined;
    trackEvent('ai_task_picker_confirmed', {
      subject: selectedSubject,
      has_topic: Boolean(finalTopic),
    });
    onConfirm(selectedSubject, finalTopic);
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={submitting ? undefined : onClose} />
        <View style={styles.sheet}>
          <View style={styles.grabber} />

          <View style={styles.header}>
            <View style={styles.headerIcon}>
              <Ionicons name="sparkles" size={20} color={Accent} />
            </View>
            <View style={styles.flex}>
              <Txt variant="section" color={Palette.text}>
                Bugün ne çalışmak istersin?
              </Txt>
              <Txt variant="tiny" color={Palette.textDim}>
                Dersini ve istersen konunu seç, Koçum tam ona göre ödev hazırlasın.
              </Txt>
            </View>
            <Pressable onPress={onClose} disabled={submitting} hitSlop={10}>
              <Ionicons name="close" size={22} color={Palette.textDim} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* 1. Adım: Ders seçimi */}
            <View style={styles.section}>
              <Txt variant="smallStrong" color={Palette.text}>
                1. Hangi dersten ödev istersin?
              </Txt>
              {formOptions.subjectGroups.map((group) => (
                <View key={group.key} style={styles.groupBlock}>
                  {formOptions.subjectGroups.length > 1 ? (
                    <Txt variant="tiny" color={Palette.textFaint} style={styles.groupLabel}>
                      {group.label}
                    </Txt>
                  ) : null}
                  <View style={styles.chipWrap}>
                    {group.options.map((opt) => {
                      const active = selectedSubject === opt.label;
                      return (
                        <PressScale
                          key={opt.label}
                          onPress={() => handleSelectSubject(opt.label)}
                          scaleTo={0.96}
                        >
                          <View style={[styles.chip, active && styles.chipActive]}>
                            <Txt variant="tiny" color={active ? '#FFFFFF' : Palette.text}>
                              {opt.label}
                            </Txt>
                          </View>
                        </PressScale>
                      );
                    })}
                  </View>
                </View>
              ))}
            </View>

            {/* 2. Adım: Konu seçimi */}
            {selectedSubject ? (
              <View style={styles.section}>
                <Txt variant="smallStrong" color={Palette.text}>
                  2. Hangi konuya odaklanalım? (İsteğe bağlı)
                </Txt>
                <View style={styles.chipWrap}>
                  <PressScale
                    onPress={() => {
                      setSelectedTopic(null);
                      setCustomTopic('');
                    }}
                    scaleTo={0.96}
                  >
                    <View
                      style={[
                        styles.chip,
                        !selectedTopic && !customTopic.trim() ? styles.chipActiveSecondary : null,
                      ]}
                    >
                      <Txt
                        variant="tiny"
                        color={!selectedTopic && !customTopic.trim() ? '#FFFFFF' : Palette.textDim}
                      >
                        Koçum önersin (Genel)
                      </Txt>
                    </View>
                  </PressScale>

                  {topics.slice(0, 18).map((t) => {
                    const active = selectedTopic === t && !customTopic.trim();
                    return (
                      <PressScale
                        key={t}
                        onPress={() => {
                          setSelectedTopic(t);
                          setCustomTopic('');
                        }}
                        scaleTo={0.96}
                      >
                        <View style={[styles.chip, active && styles.chipActive]}>
                          <Txt variant="tiny" color={active ? '#FFFFFF' : Palette.text}>
                            {t}
                          </Txt>
                        </View>
                      </PressScale>
                    );
                  })}
                </View>

                <TextInput
                  value={customTopic}
                  onChangeText={(v) => {
                    setCustomTopic(v);
                    if (v.trim()) setSelectedTopic(null);
                  }}
                  placeholder="Veya istediğin konuyu yaz (ör. Problemler, Türev...)"
                  placeholderTextColor={Palette.textFaint}
                  style={styles.customInput}
                  maxLength={80}
                />
              </View>
            ) : null}
          </ScrollView>

          <View style={styles.footer}>
            <NeonButton
              label={
                submitting
                  ? 'Ödevin hazırlanıyor...'
                  : selectedSubject
                    ? `${selectedSubject} Ödevi Oluştur`
                    : 'Önce Ders Seç'
              }
              icon={submitting ? undefined : 'sparkles'}
              color={OnboardingPalette.accent}
              size="lg"
              full
              disabled={!selectedSubject || submitting}
              onPress={handleSubmit}
            />
            {submitting ? <ActivityIndicator size="small" color={Accent} style={styles.spinner} /> : null}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(18, 16, 36, 0.58)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '84%',
    backgroundColor: Palette.surface,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    paddingHorizontal: Space.lg,
    paddingTop: Space.sm,
    paddingBottom: Space.xl,
    gap: Space.md,
  },
  grabber: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Palette.border,
    alignSelf: 'center',
    marginBottom: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
  },
  headerIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(244, 119, 50, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
  body: {
    flexGrow: 0,
  },
  bodyContent: {
    gap: Space.lg,
    paddingBottom: Space.sm,
  },
  section: {
    gap: Space.sm,
  },
  groupBlock: {
    gap: 6,
  },
  groupLabel: {
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: pillRadius(34),
    backgroundColor: Palette.bg,
    borderWidth: Border.thin,
    borderColor: Palette.border,
  },
  chipActive: {
    backgroundColor: Accent,
    borderColor: Accent,
  },
  chipActiveSecondary: {
    backgroundColor: Palette.focusBg,
    borderColor: Palette.focusBg,
  },
  customInput: {
    height: 44,
    borderRadius: Radius.md,
    borderWidth: Border.thin,
    borderColor: Palette.border,
    backgroundColor: Palette.bg,
    paddingHorizontal: Space.md,
    fontFamily: Font.medium,
    fontSize: 14,
    color: Palette.text,
    marginTop: 4,
  },
  footer: {
    paddingTop: Space.xs,
    gap: Space.xs,
  },
  spinner: {
    marginTop: 4,
  },
});
