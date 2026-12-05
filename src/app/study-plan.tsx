import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Redirect, useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Alert, Platform, StyleSheet, View } from 'react-native';

import { NeonButton, PressScale } from '@/components/button';
import { Screen, ScreenHeader } from '@/components/screen';
import { Card, ProgressBar, Txt } from '@/components/ui';
import { useDuoInvite } from '@/features/duo/invite-sheet';
import { roomPlanFromFocusParams } from '@/features/duo/room';
import { MonthCalendar, type DayMarker } from '@/features/study-plan/month-calendar';
import { PLAN_KIND_ICON, PlanItemSheet } from '@/features/study-plan/plan-item-sheet';
import { buildPlanFormOptions } from '@/features/study-plan/plan-options';
import { syncStudyPlanReminders } from '@/features/study-plan/plan-reminders';
import { useSession } from '@/lib/session';
import { isNoExamStudent } from '@/lib/student-mode';
import {
  addDaysToKey,
  createPlanItem,
  dailyStudyMinutes,
  describePlanItemSessions,
  formatMinutes,
  formatPlanDate,
  fromDateKey,
  loadStudyPlan,
  nextColorIndex,
  planColor,
  planItemFocusMinutes,
  planItemFocusParams,
  planItemMeta,
  planItemTitle,
  saveStudyPlan,
  sortPlanItems,
  toDateKey,
  weekStartKey,
  type PlanDraft,
  type StudyPlanItem,
} from '@/lib/study-plan';
import type { Student } from '@/lib/types';
import { guessYksAlan, isYksStudent, loadYksProgress, type YksAlan } from '@/lib/yks-curriculum';
import { Accent, Border, OnColor, OnboardingPalette, Palette, Radius, Space, pillRadius, softOf } from '@/theme/tokens';

export default function StudyPlanScreen() {
  const { user, loading } = useSession();

  if (loading) {
    return (
      <Screen>
        <View style={styles.flex} />
      </Screen>
    );
  }

  if (!user || user.role !== 'student') {
    return <Redirect href="/login" />;
  }

  return <StudyPlanContent student={user} />;
}

type SheetState = { open: boolean; editing: StudyPlanItem | null; key: number };

/** Açık tonlu plan renklerinde (kayısı, turuncu, yeşil) koyu yazı okunur. */
const DARK_TEXT_COLORS = new Set<string>([Palette.orange, OnboardingPalette.accent, Palette.green]);

function textOn(color: string): string {
  return DARK_TEXT_COLORS.has(color) ? Palette.text : OnColor;
}

function StudyPlanContent({ student }: { student: Student }) {
  const router = useRouter();
  const todayKey = toDateKey(new Date());
  const isYks = isYksStudent(student.grade);
  const noExam = isNoExamStudent(student.grade);

  const [items, setItems] = useState<StudyPlanItem[]>([]);
  const itemsRef = useRef<StudyPlanItem[]>([]);
  const loadedRef = useRef(false);
  const [alan, setAlan] = useState<YksAlan>(() => guessYksAlan(student) ?? 'sayisal');
  const [selectedKey, setSelectedKey] = useState(todayKey);
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [sheet, setSheet] = useState<SheetState>({ open: false, editing: null, key: 0 });

  useFocusEffect(
    useCallback(() => {
      let active = true;
      // Odak ekranından dönünce plan değişmiş olabilir (başladı, süre, bitti):
      // yeniden okunana kadar eski listeyle kayıt yapılmaz.
      loadedRef.current = false;
      Promise.all([loadStudyPlan(student.id), isYks ? loadYksProgress(student.id) : Promise.resolve(null)]).then(
        ([plan, yks]) => {
          if (!active) return;
          itemsRef.current = plan;
          loadedRef.current = true;
          setItems(plan);
          if (yks?.alan) setAlan(yks.alan);
        }
      );
      return () => {
        active = false;
      };
    }, [student.id, isYks])
  );

  const update = useCallback(
    (fn: (list: StudyPlanItem[]) => StudyPlanItem[]) => {
      if (!loadedRef.current) return;
      const next = fn(itemsRef.current);
      itemsRef.current = next;
      setItems(next);
      void saveStudyPlan(next, student.id);
      // Sabah özeti ve akşam "aksatma" hatırlatmaları plana göre yeniden kurulur.
      void syncStudyPlanReminders(next);
    },
    [student.id]
  );

  const options = useMemo(() => buildPlanFormOptions(student.grade, alan), [student.grade, alan]);
  const dailyMinutes = dailyStudyMinutes(student.dailyHours);

  const markers = useMemo(() => {
    const map: Record<string, DayMarker> = {};
    for (const item of sortPlanItems(items)) {
      const entry = map[item.date] ?? { total: 0, done: 0, colors: [] };
      entry.total += 1;
      if (item.done) entry.done += 1;
      else entry.colors.push(planColor(item));
      map[item.date] = entry;
    }
    return map;
  }, [items]);

  const dayItems = useMemo(() => sortPlanItems(items.filter((i) => i.date === selectedKey)), [items, selectedKey]);
  const dayDone = dayItems.filter((i) => i.done).length;
  const pendingCount = dayItems.length - dayDone;
  const dayPlannedMinutes = dayItems.reduce((sum, i) => sum + planItemFocusMinutes(i), 0);

  const week = useMemo(() => {
    const start = weekStartKey(selectedKey);
    const end = addDaysToKey(start, 6);
    let total = 0;
    let done = 0;
    for (const item of items) {
      if (item.date >= start && item.date <= end) {
        total += 1;
        if (item.done) done += 1;
      }
    }
    return { total, done };
  }, [items, selectedKey]);

  /** Formdaki Koçum önerisi, o güne zaten planlanmış süreyi hesaba katar. */
  const sheetPlannedMinutes = useMemo(() => {
    const date = sheet.editing?.date ?? selectedKey;
    return items
      .filter((i) => i.date === date && i.id !== sheet.editing?.id)
      .reduce((sum, i) => sum + planItemFocusMinutes(i), 0);
  }, [items, selectedKey, sheet.editing]);

  const goToDate = useCallback((key: string) => {
    const date = fromDateKey(key);
    setSelectedKey(key);
    setCursor({ year: date.getFullYear(), month: date.getMonth() });
  }, []);

  const changeMonth = useCallback(
    (delta: number) => {
      const target = new Date(cursor.year, cursor.month + delta, 1);
      const sameMonthAsToday =
        target.getFullYear() === new Date().getFullYear() && target.getMonth() === new Date().getMonth();
      setCursor({ year: target.getFullYear(), month: target.getMonth() });
      setSelectedKey(sameMonthAsToday ? todayKey : toDateKey(target));
    },
    [cursor, todayKey]
  );

  const openAdd = useCallback(() => {
    setSheet((s) => ({ open: true, editing: null, key: s.key + 1 }));
  }, []);

  const openEdit = useCallback((item: StudyPlanItem) => {
    setSheet((s) => ({ open: true, editing: item, key: s.key + 1 }));
  }, []);

  const closeSheet = useCallback(() => {
    setSheet((s) => ({ ...s, open: false }));
  }, []);

  const handleSave = useCallback(
    (draft: PlanDraft) => {
      const editing = sheet.editing;
      if (editing) {
        update((list) =>
          list.map((i) => {
            if (i.id !== editing.id) return i;
            if (draft.date === i.date) return { ...i, ...draft };
            // Başka güne taşındı: o günün planlarından farklı renk, "başladı" sıfırlanır.
            return { ...i, ...draft, colorIndex: nextColorIndex(list, draft.date, i.id), startedAt: null };
          })
        );
      } else {
        update((list) => [...list, createPlanItem(draft, nextColorIndex(list, draft.date))]);
      }
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
      closeSheet();
      if (draft.date !== selectedKey) goToDate(draft.date);
    },
    [sheet.editing, update, closeSheet, selectedKey, goToDate]
  );

  const handleDelete = useCallback(
    (item: StudyPlanItem) => {
      Alert.alert('Planı sil', `"${planItemTitle(item)}" planı silinsin mi?`, [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: () => {
            update((list) => list.filter((i) => i.id !== item.id));
            closeSheet();
          },
        },
      ]);
    },
    [update, closeSheet]
  );

  const toggleDone = useCallback(
    (item: StudyPlanItem) => {
      const nowDone = !item.done;
      update((list) =>
        list.map((i) => (i.id === item.id ? { ...i, done: nowDone, doneAt: nowDone ? new Date().toISOString() : null } : i))
      );
      if (nowDone && Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
    },
    [update]
  );

  const moveUnfinishedToNextDay = useCallback(() => {
    const nextKey = addDaysToKey(selectedKey, 1);
    update((list) => {
      const next = list.map((i) => ({ ...i }));
      for (const item of next) {
        if (item.date !== selectedKey || item.done) continue;
        // Yeni günde de her plan farklı renkte kalsın.
        item.colorIndex = nextColorIndex(next, nextKey, item.id);
        item.date = nextKey;
        item.startedAt = null;
      }
      return next;
    });
    goToDate(nextKey);
  }, [selectedKey, update, goToDate]);

  const startFocus = useCallback(
    (item: StudyPlanItem) => {
      router.push({ pathname: '/focus', params: planItemFocusParams(item) });
    },
    [router]
  );

  // Beraber Odak: plan arkadaşa davet olarak gider; ilerleme yine bu plana yazılır.
  const { open: openDuoInvite, sheet: duoInviteSheet } = useDuoInvite();
  const startDuo = useCallback(
    (item: StudyPlanItem) => {
      const params = planItemFocusParams(item);
      openDuoInvite({
        plan: roomPlanFromFocusParams(params, planItemTitle(item)),
        hostParams: { planItemId: item.id },
        soloParams: params,
        source: 'study_plan',
      });
    },
    [openDuoInvite]
  );

  const isPastDay = selectedKey < todayKey;
  const isToday = selectedKey === todayKey;

  const daySubtitle =
    dayItems.length === 0
      ? 'Henüz plan yok'
      : `${dayDone}/${dayItems.length} plan tamamlandı · ${formatMinutes(dayPlannedMinutes)} odak · Bu hafta ${week.done}/${week.total}`;

  return (
    <Screen tint={Accent}>
      <ScreenHeader
        title="Çalışma Planım"
        subtitle={noExam ? 'Günlük çalışmanı pomodoro ile planla' : 'Takvimden gün seç, o günün planını oluştur'}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/student'))}
      />

      <MonthCalendar
        year={cursor.year}
        month={cursor.month}
        selectedKey={selectedKey}
        todayKey={todayKey}
        markers={markers}
        onSelect={setSelectedKey}
        onChangeMonth={changeMonth}
        onToday={() => goToDate(todayKey)}
      />

      <View style={styles.dayHead}>
        <View style={styles.flex}>
          <Txt variant="section">{isToday ? `Bugün · ${formatPlanDate(selectedKey)}` : formatPlanDate(selectedKey)}</Txt>
          <Txt variant="tiny" color={Palette.textDim} numberOfLines={2}>
            {daySubtitle}
          </Txt>
        </View>
        <PressScale onPress={openAdd} scaleTo={0.9} hitSlop={8} accessibilityLabel="Bu güne plan oluştur">
          <View style={styles.addRound}>
            <Ionicons name="add" size={22} color={OnColor} />
          </View>
        </PressScale>
      </View>

      {dayItems.length > 0 ? (
        <ProgressBar progress={dayDone / dayItems.length} color={Palette.green} height={6} track={Palette.surfaceHi} />
      ) : null}

      {dayItems.length === 0 ? (
        <Card style={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <Ionicons name="calendar-number-outline" size={28} color={Accent} />
          </View>
          <Txt variant="bodyStrong" center>
            Henüz plan yok
          </Txt>
          <Txt variant="small" color={Palette.textDim} center>
            {isPastDay
              ? 'Bu güne plan eklenmemiş. İstersen geçmiş çalışmanı da ekleyebilirsin.'
              : noExam
                ? 'Bu gün ne üzerinde çalışacağını yaz; Koçum oturumlarını ve molalarını ayarlasın.'
                : 'Konu çalışması, soru çözümü ya da deneme ekle; Koçum oturumlarını ve molalarını ayarlasın.'}
          </Txt>
          <NeonButton label="Plan Oluştur" icon="add" color={Accent} onPress={openAdd} full />
        </Card>
      ) : (
        <View style={styles.list}>
          {dayItems.map((item) => (
            <PlanItemCard
              key={item.id}
              item={item}
              onToggle={() => toggleDone(item)}
              onEdit={() => openEdit(item)}
              onStart={() => startFocus(item)}
              onStartDuo={() => startDuo(item)}
            />
          ))}

          {pendingCount > 0 && selectedKey <= todayKey ? (
            <PressScale onPress={moveUnfinishedToNextDay} scaleTo={0.97}>
              <View style={styles.moveRow}>
                <Ionicons name="arrow-forward-circle-outline" size={18} color={Palette.textDim} />
                <Txt variant="smallStrong" color={Palette.textDim}>
                  {`Bitmeyen ${pendingCount} planı ertesi güne taşı`}
                </Txt>
              </View>
            </PressScale>
          ) : null}

          <NeonButton label="Bu Güne Plan Ekle" icon="add" color={Accent} onPress={openAdd} full />
        </View>
      )}

      {sheet.open ? (
        <PlanItemSheet
          key={sheet.key}
          visible={sheet.open}
          editing={sheet.editing}
          initialDate={selectedKey}
          options={options}
          dailyMinutes={dailyMinutes}
          plannedMinutes={sheetPlannedMinutes}
          onClose={closeSheet}
          onSave={handleSave}
          onDelete={handleDelete}
        />
      ) : null}

      {duoInviteSheet}
    </Screen>
  );
}

/**
 * Tek plan kartı: solda planın rengiyle şerit, renkli ikon, başlık, oturum
 * tekniği, plandan yapılan odak süresi ve "Başla". Karta dokununca düzenlenir,
 * yuvarlağa dokununca elle tamamlandı işaretlenir.
 */
const PlanItemCard = React.memo(function PlanItemCard({
  item,
  onToggle,
  onEdit,
  onStart,
  onStartDuo,
}: {
  item: StudyPlanItem;
  onToggle: () => void;
  onEdit: () => void;
  onStart: () => void;
  /** Arkadaşla Beraber Odak daveti. */
  onStartDuo: () => void;
}) {
  const color = planColor(item);
  const title = planItemTitle(item);
  const meta = planItemMeta(item);
  const sessions = describePlanItemSessions(item);
  const planned = planItemFocusMinutes(item);
  const focused = Math.max(0, item.focusMinutes ?? 0);
  const progress = planned > 0 ? Math.min(1, focused / planned) : 0;
  const note = item.kind !== 'pomodoro' && item.note ? item.note : null;

  return (
    <View style={[styles.itemCard, item.done && styles.itemCardDone]}>
      <View style={[styles.stripe, { backgroundColor: item.done ? Palette.green : color }]} />

      <View style={styles.itemInner}>
        <PressScale onPress={onEdit} scaleTo={0.985} style={styles.flex} accessibilityLabel={`${title} planını düzenle`}>
          <View style={styles.itemTop}>
            <View style={[styles.kindIcon, { backgroundColor: softOf(color) }]}>
              <Ionicons name={PLAN_KIND_ICON[item.kind]} size={18} color={color} />
            </View>
            <View style={styles.itemText}>
              <Txt
                variant="bodyStrong"
                color={item.done ? Palette.textDim : Palette.text}
                style={item.done && styles.strike}
                numberOfLines={2}
              >
                {title}
              </Txt>
              <Txt variant="tiny" color={Palette.textDim} numberOfLines={1}>
                {meta}
              </Txt>
            </View>
          </View>
        </PressScale>

        <PressScale
          onPress={onToggle}
          scaleTo={0.88}
          hitSlop={8}
          accessibilityLabel={item.done ? 'Tamamlanmadı olarak işaretle' : 'Tamamlandı olarak işaretle'}
        >
          <View style={[styles.check, item.done ? styles.checkDone : styles.checkEmpty]}>
            {item.done ? <Ionicons name="checkmark" size={18} color={OnColor} /> : null}
          </View>
        </PressScale>
      </View>

      <View style={styles.itemBottom}>
        {note ? (
          <Txt variant="small" color={Palette.textDim} numberOfLines={2}>
            {note}
          </Txt>
        ) : null}

        <View style={styles.itemFooter}>
          <View style={[styles.sessionChip, { backgroundColor: softOf(color) }]}>
            <Ionicons name="timer-outline" size={12} color={Palette.text} />
            <Txt variant="tiny" color={Palette.text} numberOfLines={1}>
              {sessions}
            </Txt>
          </View>
          {item.time ? (
            <View style={styles.sessionChip}>
              <Ionicons name="alarm-outline" size={12} color={Palette.textDim} />
              <Txt variant="tiny" color={Palette.textDim}>
                {item.time}
              </Txt>
            </View>
          ) : null}
          <View style={styles.flex} />
          {!item.done ? (
            <PressScale
              onPress={onStartDuo}
              scaleTo={0.94}
              hitSlop={6}
              accessibilityLabel={`${title} planını arkadaşınla beraber çalış`}
            >
              <View style={[styles.duoBtn, { borderColor: color }]}>
                <Ionicons name="people-outline" size={13} color={Palette.text} />
                <Txt variant="tiny" color={Palette.text}>
                  Beraber
                </Txt>
              </View>
            </PressScale>
          ) : null}
          {!item.done ? (
            <PressScale onPress={onStart} scaleTo={0.94} hitSlop={6} accessibilityLabel={`${title} planını başlat`}>
              <View style={[styles.startBtn, { backgroundColor: color }]}>
                <Ionicons name="play" size={12} color={textOn(color)} />
                <Txt variant="tiny" color={textOn(color)}>
                  {focused > 0 ? 'Devam Et' : 'Başla'}
                </Txt>
              </View>
            </PressScale>
          ) : null}
        </View>

        {focused > 0 ? (
          <View style={styles.progressRow}>
            <View style={styles.flex}>
              <ProgressBar
                progress={item.done ? 1 : progress}
                color={item.done ? Palette.green : color}
                height={5}
                track={Palette.surfaceHi}
              />
            </View>
            <Txt variant="tiny" color={Palette.textDim}>
              {`${formatMinutes(Math.min(focused, 24 * 60))} / ${formatMinutes(planned)}`}
            </Txt>
          </View>
        ) : null}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  flex: { flex: 1 },
  dayHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
  },
  addRound: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Accent,
  },
  emptyCard: {
    alignItems: 'center',
    gap: Space.sm,
    paddingVertical: Space.xl,
  },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.surfaceHi,
    marginBottom: Space.xs,
  },
  list: {
    gap: Space.sm,
  },
  itemCard: {
    overflow: 'hidden',
    paddingVertical: Space.md,
    paddingLeft: Space.md + 6,
    paddingRight: Space.md,
    gap: Space.sm,
    borderRadius: Radius.lg,
    borderWidth: Border.thick,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  itemCardDone: {
    borderColor: 'rgba(16, 185, 129, 0.3)',
    backgroundColor: Palette.greenSoft,
  },
  /** Kartın sol kenarındaki plan rengi. */
  stripe: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 6,
  },
  itemInner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Space.md,
  },
  itemTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
  },
  kindIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemText: {
    flex: 1,
    gap: 2,
  },
  check: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  checkDone: {
    backgroundColor: Palette.green,
  },
  checkEmpty: {
    borderWidth: 1.5,
    borderColor: Palette.textFaint,
    backgroundColor: Palette.surface,
  },
  strike: {
    textDecorationLine: 'line-through',
  },
  itemBottom: {
    gap: Space.sm,
  },
  itemFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
  },
  sessionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: pillRadius(24),
    backgroundColor: Palette.surfaceHi,
  },
  startBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: pillRadius(30),
  },
  duoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: pillRadius(30),
    borderWidth: Border.thin,
    backgroundColor: Palette.surface,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
  },
  moveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: Space.sm,
  },
});
