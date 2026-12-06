import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Txt } from '@/components/ui';
import {
  formatPhaseDuration,
  phaseStatus,
  phaseTitle,
  type FocusPhase,
  type FocusPhaseKind,
  type FocusPhaseStatus,
} from '@/features/focus/plan';
import { useI18n } from '@/i18n';
import { Palette, Space, pillRadius } from '@/theme/tokens';

/** Odak ekranında çalışma turuncu, mola yeşil. */
export const PHASE_COLOR: Record<FocusPhaseKind, string> = {
  work: Palette.orange,
  break: Palette.green,
};

/** Koyu odak zemininde okunan açık tonlar. */
export const FocusLight = Palette.bg;
export const FocusLightDim = 'rgba(248, 246, 244, 0.66)';
export const FocusLightFaint = 'rgba(248, 246, 244, 0.42)';
const LineIdle = 'rgba(248, 246, 244, 0.16)';
const DoneSoft = 'rgba(16, 185, 129, 0.18)';

export const PHASE_NODE = 30;
/** Satır yüksekliği + satırlar arası boşluk (liste yüksekliği hesabı için). */
export const PHASE_ROW_PITCH = PHASE_NODE + Space.lg;

/**
 * Akıştaki tek adım: düğüm, "1. Oturum · 60 dk" ve durum rozeti
 * (Tamamlandı / Devam ediyor / Duraklatıldı / Bekliyor).
 */
export function PhaseRow({
  phase,
  status,
  paused,
  rail,
}: {
  phase: FocusPhase;
  status: FocusPhaseStatus;
  paused: boolean;
  /** Akış listesinde düğümün altından sonraki adıma inen çizgi. */
  rail?: 'line' | 'none';
}) {
  return (
    <View style={styles.row}>
      <View style={styles.rail}>
        <PhaseNode phase={phase} status={status} />
        {rail === 'line' ? <View style={[styles.line, status === 'done' && styles.lineDone]} /> : null}
      </View>

      <View style={[styles.rowBody, rail === 'line' && styles.rowBodyGap]}>
        <View style={styles.rowText}>
          <Txt
            variant={status === 'active' ? 'bodyStrong' : 'smallStrong'}
            color={status === 'active' ? FocusLight : status === 'done' ? FocusLightFaint : FocusLightDim}
            numberOfLines={1}
            style={styles.rowTitle}
          >
            {phaseTitle(phase)}
          </Txt>
          <Txt variant="small" color={FocusLightFaint} numberOfLines={1}>
            · {formatPhaseDuration(phase.sec)}
          </Txt>
        </View>
        <StatusChip status={status} kind={phase.kind} paused={paused} />
      </View>
    </View>
  );
}

/**
 * Odak planının adım akışı: 1. Oturum → Mola → 2. Oturum … Uzun planda şu
 * anki adım görünür kalacak şekilde kendiliğinden kayar.
 */
export function FocusPipelineList({
  phases,
  index,
  paused,
  finished,
  style,
}: {
  phases: FocusPhase[];
  index: number;
  paused: boolean;
  finished: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const scrollRef = useRef<ScrollView>(null);
  const rowY = useRef<number[]>([]);

  // Bir önceki (biten) adım da görünsün diye onun hizasına kaydır.
  useEffect(() => {
    const y = rowY.current[Math.max(0, index - 1)];
    if (y !== undefined) scrollRef.current?.scrollTo({ y, animated: true });
  }, [index]);

  return (
    <ScrollView
      ref={scrollRef}
      style={style}
      contentContainerStyle={styles.list}
      showsVerticalScrollIndicator={false}
    >
      {phases.map((phase, i) => (
        <View
          key={i}
          onLayout={(e) => {
            rowY.current[i] = e.nativeEvent.layout.y;
          }}
        >
          <PhaseRow
            phase={phase}
            status={phaseStatus(i, index, finished)}
            paused={paused}
            rail={i === phases.length - 1 ? 'none' : 'line'}
          />
        </View>
      ))}
    </ScrollView>
  );
}

function PhaseNode({ phase, status }: { phase: FocusPhase; status: FocusPhaseStatus }) {
  const icon = phase.kind === 'work' ? 'timer-outline' : 'cafe-outline';
  if (status === 'done') {
    return (
      <View style={[styles.node, styles.nodeDone]}>
        <Ionicons name="checkmark" size={16} color={Palette.green} />
      </View>
    );
  }
  if (status === 'active') {
    return (
      <View style={[styles.node, { backgroundColor: PHASE_COLOR[phase.kind], borderColor: PHASE_COLOR[phase.kind] }]}>
        <Ionicons name={icon} size={15} color={Palette.text} />
      </View>
    );
  }
  return (
    <View style={styles.node}>
      <Ionicons name={icon} size={14} color={FocusLightFaint} />
    </View>
  );
}

function StatusChip({ status, kind, paused }: { status: FocusPhaseStatus; kind: FocusPhaseKind; paused: boolean }) {
  const { dict } = useI18n();
  if (status === 'done') {
    return (
      <View style={[styles.chip, { backgroundColor: DoneSoft }]}>
        <Txt variant="tiny" color={Palette.green}>
          {dict.focusUi.statusDone}
        </Txt>
      </View>
    );
  }
  if (status === 'active') {
    if (paused) {
      return (
        <View style={[styles.chip, styles.chipPaused]}>
          <Txt variant="tiny" color={FocusLight}>
            {dict.focusUi.statusPaused}
          </Txt>
        </View>
      );
    }
    return (
      <View style={[styles.chip, { backgroundColor: PHASE_COLOR[kind] }]}>
        <Txt variant="tiny" color={Palette.text}>
          {dict.focusUi.statusRunning}
        </Txt>
      </View>
    );
  }
  return (
    <View style={[styles.chip, styles.chipPending]}>
      <Txt variant="tiny" color={FocusLightFaint}>
        {dict.focusUi.statusPending}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingBottom: Space.md,
  },
  row: {
    flexDirection: 'row',
    gap: Space.md,
  },
  rail: {
    width: PHASE_NODE,
    alignItems: 'center',
  },
  node: {
    width: PHASE_NODE,
    height: PHASE_NODE,
    borderRadius: PHASE_NODE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: LineIdle,
  },
  nodeDone: {
    backgroundColor: DoneSoft,
    borderColor: Palette.green,
  },
  line: {
    flex: 1,
    width: 2,
    marginVertical: 3,
    borderRadius: 1,
    backgroundColor: LineIdle,
  },
  lineDone: {
    backgroundColor: 'rgba(16, 185, 129, 0.55)',
  },
  rowBody: {
    flex: 1,
    height: PHASE_NODE,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
  },
  /** Satır arası boşluk; soldaki bağlantı çizgisi bu boşluk boyunca uzar. */
  rowBodyGap: {
    marginBottom: Space.lg,
  },
  rowText: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  rowTitle: {
    flexShrink: 1,
  },
  chip: {
    height: 24,
    paddingHorizontal: Space.sm,
    borderRadius: pillRadius(24),
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipPaused: {
    backgroundColor: 'rgba(248, 246, 244, 0.14)',
  },
  chipPending: {
    borderWidth: 1,
    borderColor: LineIdle,
  },
});
