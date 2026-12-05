import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Segmented } from '@/components/ui';
import {
  setYksTopics,
  toggleYksTopic,
  type YksExam,
  type YksProgress,
} from '@/lib/yks-curriculum';
import { OnboardingPalette, Space } from '@/theme/tokens';

import { YksTopicTracker } from './yks-topic-tracker';

const EXAM_OPTIONS: { key: YksExam; label: string }[] = [
  { key: 'tyt', label: 'TYT Konuları' },
  { key: 'ayt', label: 'AYT Konuları' },
];

/**
 * İlk kurulumda 12. sınıf öğrencisinin TYT ve AYT'de bitirdiği konuları
 * işaretlediği adım. Değer form durumunda tutulur, kurulum bitince kaydedilir.
 */
export function YksOnboardingPicker({
  value,
  onChange,
}: {
  value: YksProgress;
  onChange: (next: YksProgress) => void;
}) {
  const [exam, setExam] = useState<YksExam>('tyt');

  return (
    <View style={styles.root}>
      <Segmented options={EXAM_OPTIONS} value={exam} onChange={setExam} color={OnboardingPalette.accent} />
      <YksTopicTracker
        key={exam}
        exam={exam}
        progress={value}
        alan={value.alan ?? 'sayisal'}
        alanChosen={value.alan !== null}
        onToggleTopic={(subjectKey, topic) => onChange(toggleYksTopic(value, subjectKey, topic))}
        onSetTopics={(subjectKey, topics, done) => onChange(setYksTopics(value, subjectKey, topics, done))}
        onChangeAlan={(alan) => onChange({ ...value, alan })}
        accent={OnboardingPalette.accent}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: Space.md,
  },
});
