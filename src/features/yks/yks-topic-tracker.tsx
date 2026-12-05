import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { PressScale } from '@/components/button';
import { Card, ProgressBar, TextField, Txt } from '@/components/ui';
import { searchSubjectUnits } from '@/lib/maarif-curriculum';
import {
  YKS_ALAN_OPTIONS,
  YKS_EXAM_LABEL,
  countYksSubject,
  getYksSubjects,
  isYksTopicDone,
  type YksAlan,
  type YksExam,
  type YksProgress,
  type YksSubject,
} from '@/lib/yks-curriculum';
import { Border, DetailAccent, OnColor, Palette, Radius, Space, pillRadius } from '@/theme/tokens';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const SUBJECT_ICONS: Record<string, IconName> = {
  Türkçe: 'book',
  Matematik: 'calculator',
  Geometri: 'shapes',
  Fizik: 'magnet',
  Kimya: 'beaker',
  Biyoloji: 'leaf',
  Tarih: 'time',
  'Tarih-1': 'time',
  'Tarih-2': 'time',
  Coğrafya: 'compass',
  'Coğrafya-1': 'compass',
  'Coğrafya-2': 'compass',
  Felsefe: 'bulb',
  'Felsefe Grubu': 'bulb',
  'Din Kültürü': 'heart',
  'Türk Dili ve Edebiyatı': 'library',
  'YDT İngilizce': 'language',
};

export function yksSubjectIcon(name: string): IconName {
  return SUBJECT_ICONS[name] ?? 'school';
}

type FilterMode = 'all' | 'done' | 'todo';

type Props = {
  exam: YksExam;
  progress: YksProgress;
  /** Listelenen AYT dersleri bu puan türüne göre seçilir. */
  alan: YksAlan;
  /** Öğrenci puan türünü kendisi seçtiyse true; seçmediyse ipucu gösterilir. */
  alanChosen: boolean;
  onToggleTopic: (subjectKey: string, topic: string) => void;
  onSetTopics: (subjectKey: string, topics: string[], done: boolean) => void;
  onChangeAlan: (alan: YksAlan) => void;
  /** Seçili ders hapı ve ilerleme çubuğunun rengi. */
  accent?: string;
};

/**
 * TYT ya da AYT konularını ders ders listeler; her konu tek dokunuşla
 * "bitti" olarak işaretlenir. Okul müfredatındaki gibi sıralı ilerleme yoktur.
 */
export function YksTopicTracker({
  exam,
  progress,
  alan,
  alanChosen,
  onToggleTopic,
  onSetTopics,
  onChangeAlan,
  accent = DetailAccent,
}: Props) {
  const subjects = useMemo(() => getYksSubjects(exam, alan), [exam, alan]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterMode>('all');

  const active: YksSubject | undefined = subjects.find((s) => s.key === selectedKey) ?? subjects[0];

  const counts = useMemo(() => {
    const map: Record<string, { done: number; total: number }> = {};
    let done = 0;
    let total = 0;
    for (const s of subjects) {
      const c = countYksSubject(progress, s);
      map[s.key] = c;
      done += c.done;
      total += c.total;
    }
    return { map, done, total };
  }, [subjects, progress]);

  const visibleUnits = useMemo(() => {
    if (!active) return [];
    const searched = searchSubjectUnits(active.units, query);
    if (filter === 'all') return searched;
    return searched
      .map((u) => ({
        ...u,
        topics: u.topics.filter((t) => {
          const done = isYksTopicDone(progress, active.key, t);
          return filter === 'done' ? done : !done;
        }),
      }))
      .filter((u) => u.topics.length > 0);
  }, [active, query, filter, progress]);

  const examLabel = YKS_EXAM_LABEL[exam];
  const examRatio = counts.total > 0 ? counts.done / counts.total : 0;
  const activeCount = active ? counts.map[active.key] : undefined;

  return (
    <View style={styles.root}>
      {/* Sınav özeti */}
      <Card style={styles.summaryCard}>
        <View style={styles.summaryTop}>
          <View style={[styles.examBadge, { backgroundColor: accent }]}>
            <Txt variant="smallStrong" color={OnColor}>
              {examLabel}
            </Txt>
          </View>
          <View style={styles.flex}>
            <Txt variant="bodyStrong">{`${examLabel} Konu Takibi`}</Txt>
            <Txt variant="tiny" color={Palette.textDim}>
              {`${counts.done} / ${counts.total} konu bitti`}
            </Txt>
          </View>
          <Txt variant="section" color={counts.done > 0 ? Palette.green : Palette.textFaint}>
            {`%${Math.round(examRatio * 100)}`}
          </Txt>
        </View>
        <ProgressBar progress={examRatio} color={Palette.green} height={8} track={Palette.surfaceHi} />

        {exam === 'ayt' ? (
          <View style={styles.alanBlock}>
            <Txt variant="tiny" color={Palette.textFaint}>
              {alanChosen
                ? `ALANIN · ${YKS_ALAN_OPTIONS.find((o) => o.key === alan)?.label ?? ''}`
                : 'ALANINI SEÇ · AYT dersleri buna göre listelenir'}
            </Txt>
            <View style={styles.alanRow}>
              {YKS_ALAN_OPTIONS.map((o) => {
                const selected = o.key === alan;
                return (
                  <PressScale
                    key={o.key}
                    onPress={() => {
                      onChangeAlan(o.key);
                      setSelectedKey(null);
                      setQuery('');
                    }}
                    scaleTo={0.95}
                    style={styles.flex}
                  >
                    <View
                      style={[
                        styles.alanChip,
                        selected && { backgroundColor: accent, borderColor: accent },
                      ]}
                    >
                      <Txt variant="tiny" color={selected ? OnColor : Palette.textDim} center numberOfLines={1}>
                        {o.short}
                      </Txt>
                    </View>
                  </PressScale>
                );
              })}
            </View>
          </View>
        ) : null}
      </Card>

      {/* Ders hapları */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.subjectRow}>
        {subjects.map((s) => {
          const selected = s.key === active?.key;
          const c = counts.map[s.key];
          const finished = c && c.total > 0 && c.done === c.total;
          return (
            <PressScale
              key={s.key}
              onPress={() => {
                setSelectedKey(s.key);
                setQuery('');
              }}
              scaleTo={0.96}
            >
              <View style={[styles.subjectPill, selected && { backgroundColor: accent, borderColor: accent }]}>
                <Ionicons
                  name={finished ? 'checkmark-circle' : yksSubjectIcon(s.name)}
                  size={15}
                  color={selected ? OnColor : finished ? Palette.green : Palette.textDim}
                />
                <Txt variant="smallStrong" color={selected ? OnColor : Palette.text}>
                  {s.name}
                </Txt>
                <View
                  style={[
                    styles.countChip,
                    { backgroundColor: selected ? 'rgba(255,255,255,0.24)' : Palette.surfaceHi },
                  ]}
                >
                  <Txt variant="tiny" color={selected ? OnColor : Palette.textDim}>
                    {`${c?.done ?? 0}/${c?.total ?? 0}`}
                  </Txt>
                </View>
              </View>
            </PressScale>
          );
        })}
      </ScrollView>

      {active && activeCount ? (
        <View style={styles.body}>
          <View style={styles.activeBanner}>
            <View style={styles.bannerTop}>
              <Ionicons name={yksSubjectIcon(active.name)} size={18} color={Palette.text} />
              <Txt variant="bodyStrong" style={styles.flex}>
                {`${examLabel} ${active.name}`}
              </Txt>
              <Txt variant="smallStrong" color={activeCount.done > 0 ? Palette.green : Palette.textFaint}>
                {`${activeCount.done}/${activeCount.total}`}
              </Txt>
            </View>
            <ProgressBar
              progress={activeCount.total > 0 ? activeCount.done / activeCount.total : 0}
              color={Palette.green}
              height={6}
              track={Palette.surfaceHi}
            />
            <Txt variant="tiny" color={Palette.textDim}>
              Bitirdiğin konuya dokun, yeşil tik alsın. Yanlışlıkla işaretlediysen tekrar dokunman yeterli.
            </Txt>
          </View>

          <View style={styles.searchBox}>
            <Ionicons name="search" size={16} color={Palette.textFaint} />
            <TextField
              value={query}
              onChangeText={setQuery}
              placeholder={`${active.name} konusu ara...`}
              style={styles.flex}
            />
            {query.length > 0 ? (
              <PressScale onPress={() => setQuery('')} scaleTo={0.9} hitSlop={8}>
                <Ionicons name="close-circle" size={18} color={Palette.textFaint} />
              </PressScale>
            ) : null}
          </View>

          <View style={styles.filterRow}>
            {(
              [
                { id: 'all', label: `Tümü (${activeCount.total})` },
                { id: 'todo', label: `Kalanlar (${activeCount.total - activeCount.done})` },
                { id: 'done', label: `Bitenler (${activeCount.done})` },
              ] as const
            ).map((f) => {
              const selected = filter === f.id;
              return (
                <PressScale key={f.id} onPress={() => setFilter(f.id)} scaleTo={0.96}>
                  <View style={[styles.filterChip, selected && { borderColor: accent, backgroundColor: Palette.surfaceHi }]}>
                    <Txt variant="tiny" color={selected ? Palette.text : Palette.textDim}>
                      {f.label}
                    </Txt>
                  </View>
                </PressScale>
              );
            })}
          </View>

          {visibleUnits.length === 0 ? (
            <Card style={styles.emptyCard}>
              <Txt variant="small" color={Palette.textDim} center>
                {filter === 'done'
                  ? 'Bu derste henüz bitirdiğin konu yok.'
                  : filter === 'todo'
                    ? 'Tebrikler, bu dersin tüm konularını bitirdin!'
                    : 'Aramana uygun konu bulunamadı.'}
              </Txt>
            </Card>
          ) : (
            visibleUnits.map((unit) => {
              const doneInUnit = unit.topics.filter((t) => isYksTopicDone(progress, active.key, t)).length;
              const allDone = doneInUnit === unit.topics.length;
              return (
                <View key={unit.name} style={styles.unit}>
                  <View style={styles.unitHead}>
                    <Txt variant="tiny" color={Palette.textFaint} style={styles.unitTitle}>
                      {`${unit.name.toLocaleUpperCase('tr-TR')} · ${doneInUnit}/${unit.topics.length}`}
                    </Txt>
                    <PressScale
                      onPress={() => onSetTopics(active.key, unit.topics, !allDone)}
                      scaleTo={0.95}
                      hitSlop={8}
                    >
                      <Txt variant="tiny" color={allDone ? Palette.textDim : Palette.green}>
                        {allDone ? 'İşaretleri kaldır' : 'Tümünü bitti yap'}
                      </Txt>
                    </PressScale>
                  </View>
                  <View style={styles.topicList}>
                    {unit.topics.map((topic) => (
                      <TopicRow
                        key={topic}
                        topic={topic}
                        done={isYksTopicDone(progress, active.key, topic)}
                        onPress={() => onToggleTopic(active.key, topic)}
                      />
                    ))}
                  </View>
                </View>
              );
            })
          )}
        </View>
      ) : null}
    </View>
  );
}

const TopicRow = React.memo(function TopicRow({
  topic,
  done,
  onPress,
}: {
  topic: string;
  done: boolean;
  onPress: () => void;
}) {
  return (
    <PressScale onPress={onPress} scaleTo={0.985}>
      <View style={[styles.topicRow, done && styles.topicRowDone]}>
        <View style={[styles.check, done ? styles.checkDone : styles.checkEmpty]}>
          {done ? <Ionicons name="checkmark" size={16} color={OnColor} /> : null}
        </View>
        <Txt variant={done ? 'bodyStrong' : 'body'} color={done ? Palette.text : Palette.textDim} style={styles.flex}>
          {topic}
        </Txt>
        {done ? (
          <View style={styles.doneChip}>
            <Txt variant="tiny" color={Palette.green}>
              Bitti
            </Txt>
          </View>
        ) : null}
      </View>
    </PressScale>
  );
});

const styles = StyleSheet.create({
  flex: { flex: 1 },
  root: {
    gap: Space.md,
  },
  summaryCard: {
    gap: Space.md,
  },
  summaryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
  },
  examBadge: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alanBlock: {
    gap: Space.xs,
  },
  alanRow: {
    flexDirection: 'row',
    gap: 6,
  },
  alanChip: {
    height: 34,
    paddingHorizontal: 6,
    borderRadius: pillRadius(34),
    borderWidth: Border.thin,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subjectRow: {
    gap: Space.sm,
    paddingVertical: 2,
  },
  subjectPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Space.md,
    paddingVertical: 9,
    borderRadius: pillRadius(40),
    borderWidth: Border.thick,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  countChip: {
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: 10,
  },
  body: {
    gap: Space.md,
  },
  activeBanner: {
    gap: Space.sm,
    padding: Space.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(251, 174, 117, 0.35)',
    backgroundColor: Palette.surface,
  },
  bannerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.xs,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  filterChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: pillRadius(28),
    borderWidth: Border.thin,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  emptyCard: {
    paddingVertical: Space.xl,
  },
  unit: {
    gap: Space.xs,
  },
  unitHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.sm,
  },
  unitTitle: {
    flex: 1,
    letterSpacing: 0.6,
  },
  topicList: {
    gap: Space.sm,
  },
  topicRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    paddingHorizontal: Space.md,
    paddingVertical: 12,
    borderRadius: Radius.md,
    borderWidth: Border.thick,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  topicRowDone: {
    borderColor: 'rgba(16, 185, 129, 0.3)',
    backgroundColor: Palette.greenSoft,
  },
  check: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkDone: {
    backgroundColor: Palette.green,
  },
  checkEmpty: {
    borderWidth: 1.5,
    borderColor: Palette.textFaint,
    backgroundColor: Palette.surface,
  },
  doneChip: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    backgroundColor: Palette.surface,
  },
});
