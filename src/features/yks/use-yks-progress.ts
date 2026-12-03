import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import {
  EMPTY_YKS_PROGRESS,
  guessYksAlan,
  loadYksProgress,
  saveYksProgress,
  setYksTopics,
  toggleYksTopic,
  type YksAlan,
  type YksProgress,
} from '@/lib/yks-curriculum';
import type { Student } from '@/lib/types';

/**
 * Öğrencinin TYT/AYT konu ilerlemesi: ekran her odaklandığında cihazdan
 * okunur, her değişiklikte hemen kaydedilir.
 */
export function useYksProgress(student: Pick<Student, 'id' | 'targetDepartment' | 'career'>) {
  const [progress, setProgress] = useState<YksProgress>(EMPTY_YKS_PROGRESS);
  const [loaded, setLoaded] = useState(false);
  const progressRef = useRef<YksProgress>(EMPTY_YKS_PROGRESS);
  const loadedRef = useRef(false);
  const studentId = student.id;

  useFocusEffect(
    useCallback(() => {
      let active = true;
      loadYksProgress(studentId).then((p) => {
        if (!active) return;
        progressRef.current = p;
        loadedRef.current = true;
        setProgress(p);
        setLoaded(true);
      });
      return () => {
        active = false;
      };
    }, [studentId])
  );

  const update = useCallback(
    (fn: (p: YksProgress) => YksProgress) => {
      // Kayıt okunmadan yapılan bir dokunuş, cihazdaki ilerlemeyi boş haliyle ezmesin.
      if (!loadedRef.current) return;
      const next = fn(progressRef.current);
      progressRef.current = next;
      setProgress(next);
      void saveYksProgress(next, studentId);
    },
    [studentId]
  );

  const toggleTopic = useCallback(
    (subjectKey: string, topic: string) => update((p) => toggleYksTopic(p, subjectKey, topic)),
    [update]
  );

  const setTopics = useCallback(
    (subjectKey: string, topics: string[], done: boolean) =>
      update((p) => setYksTopics(p, subjectKey, topics, done)),
    [update]
  );

  const setAlan = useCallback((alan: YksAlan) => update((p) => ({ ...p, alan })), [update]);

  const alan: YksAlan = progress.alan ?? guessYksAlan(student) ?? 'sayisal';

  return {
    progress,
    loaded,
    alan,
    alanChosen: progress.alan !== null,
    toggleTopic,
    setTopics,
    setAlan,
  };
}
