import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { GhostButton, IconButton, NeonButton, PressScale } from '@/components/button';
import { Txt } from '@/components/ui';
import { MAX_PLAN_SESSIONS, MIN_PLAN_SESSIONS, describePlan } from '@/features/focus/plan';
import { topicsForSubject, type PlanFormOptions } from '@/features/study-plan/plan-options';
import { SelectField } from '@/features/study-plan/select-field';
import {
  PLAN_BREAK_OPTIONS,
  SESSION_MINUTE_OPTIONS,
  TOTAL_MINUTE_OPTIONS,
  defaultTotalMinutes,
  describeSuggestion,
  suggestSessionTechnique,
} from '@/features/study-plan/session-technique';
import {
  PLAN_EXAMS,
  PLAN_KIND_LABEL,
  addDaysToKey,
  formatPlanDate,
  toDateKey,
  type PlanDraft,
  type PlanExam,
  type PlanKind,
  type StudyPlanItem,
} from '@/lib/study-plan';
import { Accent, Border, DetailAccent, Font, OnColor, Palette, Radius, Space, pillRadius } from '@/theme/tokens';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export const PLAN_KIND_ICON: Record<PlanKind, IconName> = {
  pomodoro: 'timer-outline',
  konu: 'book-outline',
  soru: 'help-circle-outline',
  deneme: 'ribbon-outline',
  tekrar: 'refresh',
  diger: 'ellipsis-horizontal',
};

const KIND_HINT: Partial<Record<PlanKind, string>> = {
  pomodoro: 'Kendi işin için odak',
  konu: 'Dersten bir konu çalış',
  soru: 'Konu ya da karma çözüm',
  deneme: 'Deneme sınavı çöz',
};

type OpenField = 'subject' | 'topic' | null;
type DenemeMode = 'exam' | 'ders';

/** Eski kayıtlardaki "tekrar" ve "diğer" yeni formda konu çalışması olarak açılır. */
function formKind(kind: PlanKind | undefined): PlanKind | null {
  if (!kind) return null;
  return kind === 'tekrar' || kind === 'diger' ? 'konu' : kind;
}

/** "1 sa", "1,5 sa", "30 dk" */
function totalLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} dk`;
  const hours = minutes / 60;
  return `${Number.isInteger(hours) ? hours : String(hours).replace('.', ',')} sa`;
}

/**
 * Plan oluşturma / düzenleme sayfası. Öğrenci önce ne yapacağını seçer
 * (Pomodoro kişisel çalışma, konu, soru, deneme), sonra kategoriye göre
 * ayrıntıyı, en son oturum tekniğini (Koçum önerir, öğrenci değiştirebilir).
 * Her açılışta yeniden monte edilir (çağıran `key` verir).
 */
export function PlanItemSheet({
  visible,
  editing,
  initialDate,
  options,
  dailyMinutes,
  plannedMinutes,
  onClose,
  onSave,
  onDelete,
}: {
  visible: boolean;
  editing: StudyPlanItem | null;
  initialDate: string;
  options: PlanFormOptions;
  /** Öğrencinin günlük çalışma hedefi (dk). */
  dailyMinutes: number;
  /** O güne zaten planlanmış odak süresi (dk); düzenlenen plan hariç. */
  plannedMinutes: number;
  onClose: () => void;
  onSave: (draft: PlanDraft) => void;
  onDelete?: (item: StudyPlanItem) => void;
}) {
  const singleCategory = options.categories.length === 1 ? options.categories[0] : null;
  const initialKind = formKind(editing?.kind) ?? singleCategory;
  const initialTotal = editing ? null : defaultTotalMinutes(dailyMinutes, plannedMinutes);
  const initialTechnique = editing
    ? {
        sessionMinutes: editing.durationMinutes ?? 25,
        sessions: editing.sessions ?? 1,
        breakMinutes: editing.breakMinutes ?? 10,
      }
    : suggestSessionTechnique(initialTotal ?? 60, initialKind ?? 'pomodoro');

  const [date, setDate] = useState(editing?.date ?? initialDate);
  const [kind, setKind] = useState<PlanKind | null>(initialKind);
  const [note, setNote] = useState(editing?.kind === 'pomodoro' ? (editing.note ?? '') : '');
  const [subject, setSubject] = useState<string | null>(editing?.subject ?? null);
  const [topic, setTopic] = useState<string | null>(editing?.topic ?? null);
  const [mixed, setMixed] = useState(Boolean(editing?.mixed));
  const [denemeMode, setDenemeMode] = useState<DenemeMode>(
    editing?.exam || (!editing && options.examChoices.length > 0) ? 'exam' : 'ders'
  );
  const [exam, setExam] = useState<PlanExam | null>(editing?.exam ?? options.examChoices[0] ?? null);
  const [openField, setOpenField] = useState<OpenField>(null);

  const [total, setTotal] = useState<number | null>(initialTotal);
  const [sessionMinutes, setSessionMinutes] = useState(initialTechnique.sessionMinutes);
  const [sessions, setSessions] = useState(initialTechnique.sessions);
  const [breakMinutes, setBreakMinutes] = useState(initialTechnique.breakMinutes);

  const subjectSections = useMemo(
    () =>
      options.subjectGroups.map((g) => ({
        key: g.key,
        title: options.subjectGroups.length > 1 ? g.label : undefined,
        options: g.options.map((o) => o.label),
      })),
    [options.subjectGroups]
  );
  const topicList = useMemo(() => topicsForSubject(options.subjectGroups, subject), [options.subjectGroups, subject]);
  const topicSections = useMemo(() => [{ key: 'topics', options: topicList }], [topicList]);

  const isFixedExam = kind === 'deneme' && denemeMode === 'exam' && exam !== null;
  const needsTechnique = kind !== null && !isFixedExam;

  const sessionOptions = useMemo(
    () =>
      SESSION_MINUTE_OPTIONS.includes(sessionMinutes as (typeof SESSION_MINUTE_OPTIONS)[number])
        ? [...SESSION_MINUTE_OPTIONS]
        : [...SESSION_MINUTE_OPTIONS, sessionMinutes].sort((a, b) => a - b),
    [sessionMinutes]
  );

  /** Toplam süre seçiliyse (öğrenci elle değiştirmediyse) Koçum'un önerisi uygulanır. */
  const applySuggestion = (minutes: number, forKind: PlanKind) => {
    const tech = suggestSessionTechnique(minutes, forKind);
    setSessionMinutes(tech.sessionMinutes);
    setSessions(tech.sessions);
    setBreakMinutes(tech.breakMinutes);
  };

  const chooseKind = (next: PlanKind) => {
    setKind(next);
    setOpenField(null);
    if (total !== null) applySuggestion(total, next);
  };

  const chooseTotal = (minutes: number) => {
    setTotal(minutes);
    applySuggestion(minutes, kind ?? 'pomodoro');
  };

  const suggestion = total !== null ? suggestSessionTechnique(total, kind ?? 'pomodoro') : null;

  // Eksik bilgi: "Planla" düğmesinin üstünde ne gerektiği yazar.
  let missing: string | null = null;
  if (!kind) missing = 'Ne çalışacağını seç';
  else if (kind === 'pomodoro' && note.trim().length < 2) missing = 'Ne çalışacağını kısaca yaz';
  else if (kind === 'konu' && !subject) missing = 'Ders seç';
  else if (kind === 'konu' && !topic) missing = 'Konu seç';
  else if (kind === 'soru' && !subject) missing = 'Ders seç';
  else if (kind === 'soru' && !mixed && !topic) missing = 'Konu seç ya da karma çözümü işaretle';
  else if (kind === 'deneme' && denemeMode === 'ders' && !subject) missing = 'Ders seç';

  const handleSave = () => {
    if (!kind || missing) return;
    const examInfo = isFixedExam && exam ? PLAN_EXAMS[exam] : null;
    const usesSubject = kind === 'konu' || kind === 'soru' || (kind === 'deneme' && !examInfo);
    onSave({
      date,
      kind,
      subject: usesSubject ? subject : null,
      topic: kind === 'konu' || (kind === 'soru' && !mixed) ? topic : null,
      mixed: kind === 'soru' ? mixed : false,
      exam: examInfo ? exam : null,
      note: kind === 'pomodoro' ? note.trim() : null,
      time: editing?.time ?? null,
      durationMinutes: examInfo ? null : sessionMinutes,
      sessions: examInfo ? examInfo.sessions.length : sessions,
      breakMinutes: examInfo ? examInfo.breakMinutes : breakMinutes,
    });
  };

  const subjectField = (label: string) => (
    <SelectField
      label={label}
      placeholder="Ders seç"
      icon="library-outline"
      value={subject}
      sections={subjectSections}
      open={openField === 'subject'}
      onToggle={() => setOpenField((f) => (f === 'subject' ? null : 'subject'))}
      onChange={(value) => {
        if (value !== subject) setTopic(null);
        setSubject(value);
        setOpenField(null);
      }}
    />
  );

  const topicField = (
    <SelectField
      label="Konu"
      placeholder={subject ? 'Konu seç' : 'Önce ders seç'}
      icon="bookmark-outline"
      value={topic}
      sections={topicSections}
      disabled={!subject}
      open={openField === 'topic'}
      onToggle={() => setOpenField((f) => (f === 'topic' ? null : 'topic'))}
      onChange={(value) => {
        setTopic(value);
        setOpenField(null);
      }}
    />
  );

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.keyboardWrap}>
          <View style={styles.sheet}>
            <View style={styles.header}>
              <View style={styles.flex}>
                <Txt variant="section">{editing ? 'Planı Düzenle' : 'Plan Oluştur'}</Txt>
                <Txt variant="tiny" color={Palette.textDim}>
                  Ne çalışacağını seç, Koçum oturumlarını ayarlasın
                </Txt>
              </View>
              <PressScale onPress={onClose} scaleTo={0.9} hitSlop={8}>
                <View style={styles.closeBtn}>
                  <Ionicons name="close" size={20} color={Palette.textDim} />
                </View>
              </PressScale>
            </View>

            <ScrollView
              style={styles.scroll}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {/* Gün */}
              <View style={styles.dateRow}>
                <PressScale onPress={() => setDate((d) => addDaysToKey(d, -1))} scaleTo={0.88} hitSlop={8}>
                  <View style={styles.dateNav}>
                    <Ionicons name="chevron-back" size={16} color={Palette.text} />
                  </View>
                </PressScale>
                <View style={styles.dateLabel}>
                  <Ionicons name="calendar-number-outline" size={16} color={Accent} />
                  <Txt variant="smallStrong">{formatPlanDate(date)}</Txt>
                </View>
                <PressScale onPress={() => setDate((d) => addDaysToKey(d, 1))} scaleTo={0.88} hitSlop={8}>
                  <View style={styles.dateNav}>
                    <Ionicons name="chevron-forward" size={16} color={Palette.text} />
                  </View>
                </PressScale>
              </View>

              {/* Kategori */}
              {options.categories.length > 1 ? (
                <Field label="Ne çalışacaksın?">
                  <View style={styles.kindGrid}>
                    {options.categories.map((k) => {
                      const selected = kind === k;
                      return (
                        <PressScale key={k} onPress={() => chooseKind(k)} scaleTo={0.96} style={styles.kindCell}>
                          <View style={[styles.kindCard, selected && styles.kindCardSelected]}>
                            <View style={[styles.kindIcon, selected && styles.kindIconSelected]}>
                              <Ionicons name={PLAN_KIND_ICON[k]} size={18} color={selected ? OnColor : Accent} />
                            </View>
                            <Txt variant="smallStrong" color={Palette.text} numberOfLines={2}>
                              {PLAN_KIND_LABEL[k]}
                            </Txt>
                            <Txt variant="tiny" color={Palette.textDim} numberOfLines={1}>
                              {KIND_HINT[k]}
                            </Txt>
                          </View>
                        </PressScale>
                      );
                    })}
                  </View>
                </Field>
              ) : null}

              {/* Pomodoro kişisel çalışma: kısa açıklama */}
              {kind === 'pomodoro' ? (
                <Field label="Ne üzerinde çalışacaksın?">
                  <TextInput
                    value={note}
                    onChangeText={setNote}
                    placeholder="Örn: İngilizce kelime, kitap okuma, proje"
                    placeholderTextColor={Palette.textFaint}
                    style={styles.input}
                    maxLength={60}
                  />
                </Field>
              ) : null}

              {/* Konu çalışması: ders → konu */}
              {kind === 'konu' ? (
                <>
                  {subjectField('Ders')}
                  {topicField}
                </>
              ) : null}

              {/* Soru çözümü: ders → karma ya da konu */}
              {kind === 'soru' ? (
                <>
                  {subjectField('Ders')}
                  {subject ? (
                    <Field label="Nasıl çözeceksin?">
                      <View style={styles.segment}>
                        <SegmentButton
                          label="Karma Çözüm"
                          icon="shuffle"
                          selected={mixed}
                          onPress={() => {
                            setMixed(true);
                            setOpenField(null);
                          }}
                        />
                        <SegmentButton
                          label="Konu Seç"
                          icon="bookmark-outline"
                          selected={!mixed}
                          onPress={() => setMixed(false)}
                        />
                      </View>
                    </Field>
                  ) : null}
                  {subject && !mixed ? topicField : null}
                </>
              ) : null}

              {/* Deneme: tam sınav (TYT/AYT/LGS) ya da ders bazlı */}
              {kind === 'deneme' ? (
                <>
                  {options.examChoices.length > 0 ? (
                    <Field label="Hangi deneme?">
                      <View style={styles.segment}>
                        {options.examChoices.map((choice) => (
                          <SegmentButton
                            key={choice}
                            label={PLAN_EXAMS[choice].short}
                            selected={denemeMode === 'exam' && exam === choice}
                            onPress={() => {
                              setDenemeMode('exam');
                              setExam(choice);
                              setOpenField(null);
                            }}
                          />
                        ))}
                        <SegmentButton
                          label="Ders"
                          selected={denemeMode === 'ders'}
                          onPress={() => setDenemeMode('ders')}
                        />
                      </View>
                    </Field>
                  ) : null}

                  {isFixedExam && exam ? (
                    <View style={styles.examCard}>
                      <View style={styles.examIcon}>
                        <Ionicons name="ribbon" size={18} color={OnColor} />
                      </View>
                      <View style={styles.flex}>
                        <Txt variant="bodyStrong">{PLAN_EXAMS[exam].label}</Txt>
                        <Txt variant="tiny" color={Palette.textDim}>
                          {PLAN_EXAMS[exam].sessions.length > 1
                            ? `${PLAN_EXAMS[exam].detail}, aralarında ${PLAN_EXAMS[exam].breakMinutes} dk mola. Süreyi sınavdaki gibi tutarız.`
                            : `${PLAN_EXAMS[exam].detail}. Süreyi sınavdaki gibi tutarız.`}
                        </Txt>
                      </View>
                    </View>
                  ) : (
                    subjectField(options.examChoices.length > 0 ? 'Hangi dersin denemesi?' : 'Ders')
                  )}
                </>
              ) : null}

              {/* Oturum tekniği: toplam süre → oturum süresi → oturum sayısı → mola */}
              {needsTechnique ? (
                <View style={styles.techCard}>
                  <View style={styles.techHead}>
                    <Txt variant="bodyStrong" style={styles.flex}>
                      Oturum Tekniği
                    </Txt>
                    <View style={styles.coachBadge}>
                      <Ionicons name="sparkles" size={12} color={DetailAccent} />
                      <Txt variant="tiny" color={Accent}>
                        Koçum önerisi
                      </Txt>
                    </View>
                  </View>

                  <Field label={date === toDateKey(new Date()) ? 'Bugün ne kadar çalışacaksın?' : 'O gün ne kadar çalışacaksın?'}>
                    <View style={styles.wrapRow}>
                      {TOTAL_MINUTE_OPTIONS.map((m) => (
                        <Chip key={m} label={totalLabel(m)} selected={total === m} onPress={() => chooseTotal(m)} />
                      ))}
                    </View>
                  </Field>

                  {total !== null && suggestion ? (
                    <View style={styles.suggestion}>
                      <Ionicons name="sparkles" size={14} color={DetailAccent} />
                      <Txt variant="tiny" color={Palette.text} style={styles.flex}>
                        {`Koçum önerisi: ${describeSuggestion(total, suggestion)}`}
                      </Txt>
                    </View>
                  ) : null}

                  <Field label="Oturum süresi">
                    <View style={styles.wrapRow}>
                      {sessionOptions.map((m) => (
                        <Chip
                          key={m}
                          label={`${m} dk`}
                          selected={sessionMinutes === m}
                          onPress={() => {
                            setSessionMinutes(m);
                            setTotal(null);
                          }}
                        />
                      ))}
                    </View>
                  </Field>

                  <View style={styles.counterRow}>
                    <View style={styles.flex}>
                      <Txt variant="smallStrong">Oturum sayısı</Txt>
                      <Txt variant="tiny" color={Palette.textDim}>
                        Arka arkaya kaç oturum?
                      </Txt>
                    </View>
                    <IconButton
                      icon="remove"
                      size={34}
                      disabled={sessions <= MIN_PLAN_SESSIONS}
                      style={sessions <= MIN_PLAN_SESSIONS ? styles.counterDisabled : undefined}
                      onPress={() => {
                        setSessions((n) => Math.max(MIN_PLAN_SESSIONS, n - 1));
                        setTotal(null);
                      }}
                    />
                    <Txt variant="section" center style={styles.count}>
                      {sessions}
                    </Txt>
                    <IconButton
                      icon="add"
                      size={34}
                      color={DetailAccent}
                      disabled={sessions >= MAX_PLAN_SESSIONS}
                      style={sessions >= MAX_PLAN_SESSIONS ? styles.counterDisabled : undefined}
                      onPress={() => {
                        setSessions((n) => Math.min(MAX_PLAN_SESSIONS, n + 1));
                        setTotal(null);
                      }}
                    />
                  </View>

                  {sessions > 1 ? (
                    <Field label="Mola süresi">
                      <View style={styles.wrapRow}>
                        {PLAN_BREAK_OPTIONS.map((m) => (
                          <Chip
                            key={m}
                            label={`${m} dk`}
                            selected={breakMinutes === m}
                            onPress={() => {
                              setBreakMinutes(m);
                              setTotal(null);
                            }}
                          />
                        ))}
                      </View>
                    </Field>
                  ) : null}

                  <View style={styles.summaryRow}>
                    <Ionicons
                      name={sessions > 1 ? 'git-network-outline' : 'timer-outline'}
                      size={14}
                      color={Palette.textFaint}
                    />
                    <Txt variant="tiny" color={Palette.textDim} style={styles.flex}>
                      {describePlan({ workSec: sessionMinutes * 60, sessions, breakSec: breakMinutes * 60 })}
                    </Txt>
                  </View>
                </View>
              ) : null}

              {editing && onDelete ? (
                <PressScale onPress={() => onDelete(editing)} scaleTo={0.97}>
                  <View style={styles.deleteRow}>
                    <Ionicons name="trash-outline" size={16} color={Palette.pink} />
                    <Txt variant="smallStrong" color={Palette.pink}>
                      Planı sil
                    </Txt>
                  </View>
                </PressScale>
              ) : null}
            </ScrollView>

            {missing && kind ? (
              <Txt variant="tiny" color={Palette.textDim} center>
                {missing}
              </Txt>
            ) : null}
            <View style={styles.actions}>
              <GhostButton label="Vazgeç" onPress={onClose} style={styles.flex} full />
              <NeonButton
                label={editing ? 'Kaydet' : 'Planla'}
                icon={editing ? undefined : 'calendar-number'}
                color={Accent}
                onPress={handleSave}
                disabled={Boolean(missing)}
                style={styles.flex}
                full
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.field}>
      <Txt variant="smallStrong" color={Palette.text}>
        {label}
      </Txt>
      {children}
    </View>
  );
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <PressScale onPress={onPress} scaleTo={0.95}>
      <View style={[styles.chip, selected && styles.chipSelected]}>
        <Txt variant="tiny" color={selected ? OnColor : Palette.textDim} numberOfLines={1}>
          {label}
        </Txt>
      </View>
    </PressScale>
  );
}

function SegmentButton({
  label,
  icon,
  selected,
  onPress,
}: {
  label: string;
  icon?: IconName;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <PressScale onPress={onPress} scaleTo={0.96} style={styles.flex}>
      <View style={[styles.segmentBtn, selected && styles.segmentBtnSelected]}>
        {icon ? <Ionicons name={icon} size={14} color={selected ? OnColor : Palette.textDim} /> : null}
        <Txt variant="smallStrong" color={selected ? OnColor : Palette.textDim} numberOfLines={1}>
          {label}
        </Txt>
      </View>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  overlay: {
    flex: 1,
    backgroundColor: Palette.overlay,
    justifyContent: 'flex-end',
  },
  keyboardWrap: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '94%',
    backgroundColor: Palette.surface,
    borderTopLeftRadius: Radius.sheet,
    borderTopRightRadius: Radius.sheet,
    paddingHorizontal: Space.lg,
    paddingTop: Space.lg,
    paddingBottom: Space.xl,
    gap: Space.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Palette.surfaceHi,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    // Sayfa %94 yükseklikle sınırlı; içerik uzunsa butonlar dışarı taşmasın, liste kaydırılsın.
    flexGrow: 0,
    flexShrink: 1,
  },
  scrollContent: {
    gap: Space.lg,
    paddingBottom: Space.sm,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
  },
  dateNav: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.surfaceHi,
  },
  dateLabel: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 40,
    borderRadius: pillRadius(40),
    backgroundColor: Palette.bg,
    borderWidth: Border.thin,
    borderColor: Palette.border,
  },
  field: {
    gap: Space.sm,
  },
  kindGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space.sm,
  },
  kindCell: {
    width: '48.5%',
    flexGrow: 1,
  },
  kindCard: {
    /** Aynı satırdaki kartlar eşit boyda: hücre satır yüksekliğine uzar, kart da hücreyi doldurur. */
    flexGrow: 1,
    minHeight: 104,
    gap: 4,
    padding: Space.md,
    borderRadius: Radius.md,
    borderWidth: Border.thin,
    borderColor: Palette.border,
    backgroundColor: Palette.bg,
  },
  kindCardSelected: {
    borderColor: Accent,
    borderWidth: 1.5,
    backgroundColor: Palette.surfaceHi,
  },
  kindIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.surfaceHi,
    marginBottom: 2,
  },
  kindIconSelected: {
    backgroundColor: Accent,
  },
  input: {
    height: 48,
    borderRadius: Radius.md,
    backgroundColor: Palette.bg,
    borderWidth: Border.thin,
    borderColor: Palette.border,
    paddingHorizontal: Space.md,
    color: Palette.text,
    fontFamily: Font.regular,
    fontSize: 14,
  },
  segment: {
    flexDirection: 'row',
    gap: 6,
  },
  segmentBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: 40,
    paddingHorizontal: Space.sm,
    borderRadius: pillRadius(40),
    borderWidth: Border.thin,
    borderColor: Palette.border,
    backgroundColor: Palette.bg,
  },
  segmentBtnSelected: {
    backgroundColor: Accent,
    borderColor: Accent,
  },
  examCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    padding: Space.md,
    borderRadius: Radius.md,
    backgroundColor: Palette.surfaceHi,
  },
  examIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Accent,
  },
  techCard: {
    gap: Space.md,
    padding: Space.md,
    borderRadius: Radius.lg,
    borderWidth: Border.thin,
    borderColor: Palette.border,
    backgroundColor: Palette.bg,
  },
  techHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
  },
  coachBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: pillRadius(22),
    backgroundColor: Palette.orangeSoft,
  },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: Space.sm,
    borderRadius: Radius.sm,
    backgroundColor: Palette.surface,
    borderWidth: Border.thin,
    borderColor: 'rgba(251, 174, 117, 0.45)',
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: pillRadius(34),
    borderWidth: Border.thin,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  chipSelected: {
    backgroundColor: Accent,
    borderColor: Accent,
  },
  counterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
  },
  counterDisabled: {
    opacity: 0.4,
  },
  count: {
    minWidth: 26,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: Space.sm,
    borderTopWidth: Border.thin,
    borderTopColor: Palette.border,
  },
  deleteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: Space.sm,
  },
  actions: {
    flexDirection: 'row',
    gap: Space.sm,
  },
});
