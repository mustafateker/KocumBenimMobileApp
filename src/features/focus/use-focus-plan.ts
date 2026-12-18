import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';

import { advanceTimeline, upcomingPhaseAlerts, type FocusPhase } from '@/features/focus/plan';
import { cancelFocusPlanAlerts, scheduleFocusPlanAlerts } from '@/features/focus/plan-notifications';

export type FocusPlanStatus = 'idle' | 'running' | 'paused' | 'finished';
export type FocusPlanFinishReason = 'done' | 'ended';

/** Kayda gidecek bir çalışma oturumu (logFocusSession ile aynı alanlar). */
export type PlanSessionInfo = {
  session: number;
  plannedSec: number;
  actualSec: number;
  startedAt: string;
};

type Options = {
  phases: FocusPhase[];
  /** Bir çalışma oturumu bittiğinde: süre dolunca ya da öğrenci erken bitirip kaydedince. */
  onSessionComplete: (info: PlanSessionInfo) => void;
  /** Adım değiştiğinde (oturum → mola, mola → oturum). to null ise plan bitti. */
  onPhaseChange?: (from: FocusPhase, to: FocusPhase | null) => void;
  /** Plan bittiğinde ('done') ya da öğrenci bitirdiğinde ('ended'); bir kez. */
  onFinish: (reason: FocusPlanFinishReason) => void;
};

/** Tek oturumlu sayaçla aynı kural: bundan kısa yarım oturum kaydedilmez. */
const MIN_SAVE_SEC = 30;

/**
 * Çok oturumlu odak planının zamanlayıcısı: oturum → mola → oturum adımlarını
 * sırayla işletir.
 *
 * Geçen süre duvar saatinden hesaplanır (aralık saymaz). Ekran kilitliyken ya da
 * uygulama arka plandayken geçen süre dönüşte adımlara dağıtılır; aradaki
 * oturumlar da kayda gider. Her adım geçişi için cihazda bildirim kurulur.
 */
export function useFocusPlan({ phases, onSessionComplete, onPhaseChange, onFinish }: Options) {
  const [status, setStatus] = useState<FocusPlanStatus>('idle');
  const [index, setIndex] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);

  /** Halka animasyonu JS render'ına bağlı kalmasın diye ayrı tutulur. */
  const progress = useSharedValue(0);

  const statusRef = useRef<FocusPlanStatus>('idle');
  const indexRef = useRef(0);
  /** Şu anki kesintisiz çalışma diliminin başladığı an (ms); duraklatılmışsa null. */
  const segmentStartRef = useRef<number | null>(null);
  /** Şu anki adımda önceki dilimlerden biriken süre (sn). */
  const accumulatedRef = useRef(0);
  /** Şu anki adımın gerçekte başladığı an (ms). */
  const phaseStartedAtRef = useRef(0);
  const handlersRef = useRef({ onSessionComplete, onPhaseChange, onFinish });

  // Geri çağırmalar her render'da değişebilir; zamanlayıcı hep güncelini çağırsın.
  useEffect(() => {
    handlersRef.current = { onSessionComplete, onPhaseChange, onFinish };
  });

  const setPlanStatus = useCallback((next: FocusPlanStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const currentElapsed = useCallback(() => {
    const live = segmentStartRef.current !== null ? (Date.now() - segmentStartRef.current) / 1000 : 0;
    return accumulatedRef.current + live;
  }, []);

  const show = useCallback(
    (i: number, elapsed: number) => {
      setIndex(i);
      setElapsedSec(Math.floor(elapsed));
      // Reanimated paylaşılan değerleri mutasyon için tasarlandı; React
      // Compiler'ın değişmezlik kuralı bu kullanımı tanımıyor.
      // eslint-disable-next-line react-hooks/immutability
      progress.value = Math.min(1, elapsed / phases[i].sec);
    },
    [phases, progress]
  );

  /**
   * Duvar saatine göre adımları ilerletir; biten çalışma oturumlarını kayda
   * yollar. Plan hâlâ sürüyorsa (çalışıyor ya da duraklatılmış) true döner.
   */
  const sync = useCallback((): boolean => {
    if (statusRef.current !== 'running' && statusRef.current !== 'paused') return false;
    const from = indexRef.current;
    const elapsed = currentElapsed();
    const step = advanceTimeline(phases, from, elapsed);
    if (step.completed.length === 0) {
      show(from, elapsed);
      return true;
    }

    // Sınırlar şu anki kesintisiz dilimde aşıldı: her adımın gerçek başlangıç
    // ve bitiş anı buradan geriye doğru bulunur.
    const now = Date.now();
    let phaseStart = phaseStartedAtRef.current;
    let phaseEnd = now - (elapsed - phases[from].sec) * 1000;
    for (const i of step.completed) {
      const phase = phases[i];
      if (i !== from) {
        phaseStart = phaseEnd;
        phaseEnd = phaseStart + phase.sec * 1000;
      }
      if (phase.kind === 'work') {
        handlersRef.current.onSessionComplete({
          session: phase.session,
          plannedSec: phase.sec,
          actualSec: phase.sec,
          startedAt: new Date(phaseStart).toISOString(),
        });
      }
    }

    indexRef.current = step.index;
    if (step.finished) {
      segmentStartRef.current = null;
      accumulatedRef.current = phases[step.index].sec;
      setPlanStatus('finished');
      show(step.index, phases[step.index].sec);
      handlersRef.current.onPhaseChange?.(phases[from], null);
      handlersRef.current.onFinish('done');
      return false;
    }
    phaseStartedAtRef.current = phaseEnd;
    accumulatedRef.current = step.elapsedSec;
    segmentStartRef.current = statusRef.current === 'running' ? now : null;
    show(step.index, step.elapsedSec);
    handlersRef.current.onPhaseChange?.(phases[from], phases[step.index]);
    return true;
  }, [currentElapsed, phases, setPlanStatus, show]);

  /* Saniye tik'i — yalnızca çalışırken döner. */
  useEffect(() => {
    if (status !== 'running') return;
    sync();
    const id = setInterval(sync, 500);
    return () => clearInterval(id);
  }, [status, sync]);

  /* Arka plandan dönünce: yalnızca mola (break) fazında aradaki süreyi işle;
     çalışma fazında arka plan kilidi yönetir. */
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active' && phases[indexRef.current]?.kind === 'break') {
        sync();
      }
    });
    return () => sub.remove();
  }, [phases, sync]);

  /* Ekrandan çıkınca bekleyen ve bildirim merkezinde biriken geçiş bildirimlerini temizle. */
  useEffect(() => () => void cancelFocusPlanAlerts({ dismissDelivered: true }), []);

  const scheduleAlertsFrom = useCallback(
    (i: number, elapsed: number, cancelFrom: number) => {
      void scheduleFocusPlanAlerts(upcomingPhaseAlerts(phases, i, elapsed), cancelFrom);
    },
    [phases]
  );

  const start = useCallback(() => {
    if (statusRef.current !== 'idle' || phases.length === 0) return;
    const now = Date.now();
    indexRef.current = 0;
    accumulatedRef.current = 0;
    segmentStartRef.current = now;
    phaseStartedAtRef.current = now;
    show(0, 0);
    setPlanStatus('running');
    // Önceki (yarıda kalmış) bir planın bildirimleri de bu sırada temizlenir.
    scheduleAlertsFrom(0, 0, 0);
  }, [phases.length, scheduleAlertsFrom, setPlanStatus, show]);

  const pause = useCallback(() => {
    if (statusRef.current !== 'running') return;
    // Tam o anda son adım bittiyse duraklatılacak bir şey kalmadı.
    if (!sync()) return;
    accumulatedRef.current = currentElapsed();
    segmentStartRef.current = null;
    setPlanStatus('paused');
    void cancelFocusPlanAlerts();
  }, [currentElapsed, setPlanStatus, sync]);

  const resume = useCallback(() => {
    if (statusRef.current !== 'paused') return;
    segmentStartRef.current = Date.now();
    setPlanStatus('running');
    scheduleAlertsFrom(indexRef.current, accumulatedRef.current, indexRef.current);
  }, [scheduleAlertsFrom, setPlanStatus]);

  /** Molayı erken bitirip sıradaki oturuma geçer (duraklatılmışsa da başlatır). */
  const skipBreak = useCallback(() => {
    if (!sync()) return;
    const from = indexRef.current;
    const phase = phases[from];
    const next = phases[from + 1];
    if (phase.kind !== 'break' || !next) return;
    const now = Date.now();
    indexRef.current = from + 1;
    accumulatedRef.current = 0;
    segmentStartRef.current = now;
    phaseStartedAtRef.current = now;
    show(from + 1, 0);
    setPlanStatus('running');
    // Atlanan molanın "mola bitti" bildirimi de iptal edilip kalanlar yeniden kurulur.
    scheduleAlertsFrom(from + 1, 0, from);
    handlersRef.current.onPhaseChange?.(phase, next);
  }, [phases, scheduleAlertsFrom, setPlanStatus, show, sync]);

  /**
   * Planı öğrenci bitirir. Çalışma oturumunun ortasındaysa ve en az 30 sn
   * odaklandıysa o ana kadarki süre de kaydedilir; kalan adımlar iptal olur.
   */
  const end = useCallback(() => {
    // Plan başlamadıysa ya da tam o anda son adım da bittiyse ('done' ile kapandı) yapılacak bir şey yok.
    if (!sync()) return;
    const phase = phases[indexRef.current];
    const elapsed = Math.floor(currentElapsed());
    segmentStartRef.current = null;
    accumulatedRef.current = elapsed;
    setPlanStatus('finished');
    void cancelFocusPlanAlerts();
    if (phase.kind === 'work' && elapsed >= MIN_SAVE_SEC) {
      handlersRef.current.onSessionComplete({
        session: phase.session,
        plannedSec: phase.sec,
        actualSec: elapsed,
        startedAt: new Date(phaseStartedAtRef.current).toISOString(),
      });
    }
    handlersRef.current.onFinish('ended');
  }, [currentElapsed, phases, setPlanStatus, sync]);

  /**
   * Arka plana alınma nedeniyle katı iptal: mevcut çalışma oturumu kaydedilmez,
   * zamanlayıcı anında durdurulur ve bekleyen bildirimler silinir.
   */
  const cancel = useCallback(() => {
    segmentStartRef.current = null;
    setPlanStatus('finished');
    void cancelFocusPlanAlerts({ dismissDelivered: true });
  }, [setPlanStatus]);

  const phase = phases[index];

  return {
    status,
    index,
    phase,
    elapsedSec,
    remainingSec: Math.max(0, phase.sec - elapsedSec),
    progress,
    start,
    pause,
    resume,
    skipBreak,
    end,
    cancel,
  };
}
