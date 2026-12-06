import { Ionicons } from '@expo/vector-icons';
import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { PressScale } from '@/components/button';
import { Card, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { PLAN_COLORS, toDateKey } from '@/lib/study-plan';
import { Accent, DetailAccent, OnColor, Palette, Space, pillRadius } from '@/theme/tokens';

/** Günün planları: her plan kendi renginde bir nokta (en fazla 3); hepsi bittiyse yeşil tik. */
export type DayMarker = { total: number; done: number; colors: string[] };

const MAX_DOTS = 3;

/** Pazartesi ile başlayan ay ızgarası; ay dışındaki hücreler null. */
function buildMonthCells(year: number, month: number): (string | null)[] {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (string | null)[] = Array.from({ length: offset }, () => null);
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(toDateKey(new Date(year, month, day)));
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function MonthCalendar({
  year,
  month,
  selectedKey,
  todayKey,
  markers,
  onSelect,
  onChangeMonth,
  onToday,
}: {
  year: number;
  /** 0-11 */
  month: number;
  selectedKey: string;
  todayKey: string;
  markers: Record<string, DayMarker>;
  onSelect: (key: string) => void;
  onChangeMonth: (delta: number) => void;
  onToday: () => void;
}) {
  const { dict } = useI18n();
  const weeks = useMemo(() => {
    const cells = buildMonthCells(year, month);
    const rows: (string | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
    return rows;
  }, [year, month]);

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <PressScale onPress={() => onChangeMonth(-1)} scaleTo={0.88} hitSlop={10}>
          <View style={styles.navBtn}>
            <Ionicons name="chevron-back" size={18} color={Palette.text} />
          </View>
        </PressScale>
        <Txt variant="section" style={styles.flex} center>
          {`${dict.plan.months[month]} ${year}`}
        </Txt>
        <PressScale onPress={() => onChangeMonth(1)} scaleTo={0.88} hitSlop={10}>
          <View style={styles.navBtn}>
            <Ionicons name="chevron-forward" size={18} color={Palette.text} />
          </View>
        </PressScale>
      </View>

      <View style={styles.row}>
        {dict.plan.weekdaysShort.map((d) => (
          <View key={d} style={styles.cell}>
            <Txt variant="tiny" color={Palette.textFaint} center>
              {d}
            </Txt>
          </View>
        ))}
      </View>

      {weeks.map((week, wi) => (
        <View key={wi} style={styles.row}>
          {week.map((key, di) => {
            if (!key) return <View key={`e-${wi}-${di}`} style={styles.cell} />;
            const selected = key === selectedKey;
            const isToday = key === todayKey;
            const marker = markers[key];
            const allDone = marker && marker.total > 0 && marker.done === marker.total;
            const dayNum = parseInt(key.slice(8), 10);
            return (
              <PressScale key={key} onPress={() => onSelect(key)} scaleTo={0.9} style={styles.cell}>
                <View
                  style={[
                    styles.day,
                    isToday && !selected && styles.dayToday,
                    selected && styles.daySelected,
                  ]}
                >
                  <Txt
                    variant={selected || isToday ? 'smallStrong' : 'small'}
                    color={selected ? OnColor : isToday ? Accent : Palette.text}
                  >
                    {String(dayNum)}
                  </Txt>
                </View>
                <View style={styles.markerSlot}>
                  {marker && marker.total > 0 ? (
                    allDone ? (
                      <Ionicons name="checkmark" size={11} color={Palette.green} />
                    ) : (
                      marker.colors.slice(0, MAX_DOTS).map((color, i) => (
                        <View key={i} style={[styles.marker, { backgroundColor: color }]} />
                      ))
                    )
                  ) : null}
                </View>
              </PressScale>
            );
          })}
        </View>
      ))}

      <View style={styles.footer}>
        <View style={styles.legend}>
          <View style={styles.markerSlot}>
            {PLAN_COLORS.slice(0, MAX_DOTS).map((color) => (
              <View key={color} style={[styles.marker, { backgroundColor: color }]} />
            ))}
          </View>
          <Txt variant="tiny" color={Palette.textDim}>
            {dict.plan.plansLegend}
          </Txt>
          <Ionicons name="checkmark" size={11} color={Palette.green} style={styles.legendGap} />
          <Txt variant="tiny" color={Palette.textDim}>
            {dict.plan.allDoneLegend}
          </Txt>
        </View>
        <PressScale onPress={onToday} scaleTo={0.94} hitSlop={8}>
          <View style={styles.todayChip}>
            <Txt variant="tiny" color={Accent}>
              {dict.plan.backToToday}
            </Txt>
          </View>
        </PressScale>
      </View>
    </Card>
  );
}

const DAY_SIZE = 36;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: {
    paddingHorizontal: Space.md,
    paddingVertical: Space.md,
    gap: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    marginBottom: Space.sm,
  },
  navBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.surfaceHi,
  },
  row: {
    flexDirection: 'row',
  },
  cell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 2,
  },
  day: {
    width: DAY_SIZE,
    height: DAY_SIZE,
    borderRadius: DAY_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayToday: {
    borderWidth: 1.5,
    borderColor: DetailAccent,
  },
  daySelected: {
    backgroundColor: Accent,
  },
  markerSlot: {
    height: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  marker: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Space.sm,
  },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendGap: {
    marginLeft: Space.sm,
  },
  todayChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: pillRadius(26),
    backgroundColor: Palette.surfaceHi,
  },
});
