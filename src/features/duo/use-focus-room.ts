import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import {
  HEARTBEAT_MS,
  REACTION_COOLDOWN_MS,
  RESULT_POLL_MAX_MS,
  RESULT_POLL_MS,
  duoOutcome,
  latestReactionId,
  reactionMessage,
  unseenPartnerReactions,
} from '@/features/duo/room';
import { getActiveLocale, getDict } from '@/i18n';
import { trackEvent } from '@/lib/analytics';
import { getFocusRoom, leaveFocusRoom, sendFocusRoomHeartbeat, sendFocusRoomReaction } from '@/lib/api';
import type { FocusRoom, FocusRoomPhase, FocusRoomReactionKind } from '@/lib/types';

/** Bu cihazdaki sayacın o anki durumu (arkadaşın kartında görünür). */
export type RoomTimerState = {
  phase: Exclude<FocusRoomPhase, 'left'>;
  session: number;
  remainingSec: number;
};

/** Tepki ya da arkadaşın durumu değişti (bitirdi, ayrıldı). */
export type RoomToastKind = FocusRoomReactionKind | 'partnerDone' | 'partnerLeft';

export type RoomToast = {
  id: string;
  kind: RoomToastKind;
  /** Kalın yazılan baş kısım: "Ayşe:" ya da "Ayşe". */
  title: string;
  message: string;
};

/**
 * focus: odak ekranı açık, düzenli durum bildirilir.
 * result: sonuç ekranı, arkadaşın bitirmesi bekleniyor (oda kontrol edilir).
 * off: hiçbir şey yapılmaz.
 */
export type FocusRoomMode = 'focus' | 'result' | 'off';

/** Ekran açılmadan hemen önce gelen tepki de bu kadar yeniyse gösterilir. */
const FRESH_REACTION_MS = 15000;
const TOAST_MS = 3500;

type PartnerFlags = { left: boolean; completed: boolean };

/**
 * Beraber Odak odasının canlı durumu. Odak ekranı açıkken birkaç saniyede bir
 * bu cihazın durumunu bildirir ve arkadaşın durumunu alır; uygulama arka plana
 * geçerken hemen "çıktım" der. Ağ hatası sayacı etkilemez: bir sonraki
 * bildirimde durum düzelir.
 */
export function useFocusRoom(roomId: number | null, timer: RoomTimerState, mode: FocusRoomMode) {
  const [room, setRoom] = useState<FocusRoom | null>(null);
  const [toast, setToast] = useState<RoomToast | null>(null);
  const [cooldown, setCooldown] = useState(false);
  const [lastSent, setLastSent] = useState<FocusRoomReactionKind | null>(null);

  const timerRef = useRef(timer);
  const modeRef = useRef(mode);
  const lastSeenReactionRef = useRef<number | null>(null);
  const partnerFlagsRef = useRef<PartnerFlags | null>(null);
  /** Son uygulanan yanıtın sunucu saati: geç gelen eski yanıt yenisini ezmesin. */
  const appliedAtRef = useRef(0);
  const inflightRef = useRef(false);
  /** Bildirim sürerken adım değiştiyse, biter bitmez bir daha gönderilir. */
  const pendingRef = useRef(false);
  /** Son bildirilen adım ("work:2"): aynı adım için hemen tekrar gönderilmez. */
  const sentStepRef = useRef<string | null>(null);
  const mountedRef = useRef(true);

  // Zamanlayıcı her yarım saniyede değişir; bildirim hep güncel değeri okusun.
  useEffect(() => {
    timerRef.current = timer;
    modeRef.current = mode;
  });

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const apply = useCallback((next: FocusRoom) => {
    if (!mountedRef.current) return;
    const at = Date.parse(next.serverTime) || 0;
    if (at < appliedAtRef.current) return;
    appliedAtRef.current = at;
    setRoom(next);
    const duoDict = getDict(getActiveLocale()).duo;
    const name = next.partner?.name ?? duoDict.friendFallback;
    let nextToast: RoomToast | null = null;

    // Arkadaşın durumu değiştiyse (odak sırasında) kısa bir haber.
    const flags: PartnerFlags | null = next.partner
      ? { left: next.partner.left, completed: next.partner.completed }
      : null;
    const prev = partnerFlagsRef.current;
    partnerFlagsRef.current = flags;
    if (prev && flags && modeRef.current === 'focus') {
      if (!prev.left && flags.left) {
        nextToast = {
          id: `left-${next.id}`,
          kind: 'partnerLeft',
          title: name,
          message: duoDict.toastLeft,
        };
      } else if (!prev.completed && flags.completed) {
        nextToast = {
          id: `done-${next.id}`,
          kind: 'partnerDone',
          title: name,
          message: duoDict.toastDone,
        };
      }
    }

    const seen = lastSeenReactionRef.current;
    let fresh = unseenPartnerReactions(next, seen ?? 0);
    if (seen === null) {
      // İlk yüklemede eski tepkiler tekrar gösterilmez; yalnızca az önce gelen.
      const serverNow = Date.parse(next.serverTime);
      fresh = fresh.filter((r) => serverNow - Date.parse(r.at) < FRESH_REACTION_MS);
    }
    lastSeenReactionRef.current = Math.max(seen ?? 0, latestReactionId(next));
    const last = fresh[fresh.length - 1];
    if (last && !nextToast) {
      nextToast = {
        id: `r-${last.id}`,
        kind: last.kind,
        title: `${name}:`,
        message: reactionMessage(last.kind),
      };
    }

    if (nextToast) {
      setToast(nextToast);
      if (Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      }
    }
  }, []);

  /** Uygulama arka plana geçerken: arkadaşı beklemeden "uygulamadan çıktı" görür. */
  const beatAway = useCallback(() => {
    if (!roomId) return;
    sendFocusRoomHeartbeat(roomId, { ...timerRef.current, away: true }).catch(() => {});
  }, [roomId]);

  const beat = useCallback(async () => {
    if (!roomId) return;
    if (inflightRef.current) {
      pendingRef.current = true;
      return;
    }
    inflightRef.current = true;
    let sentActive = false;
    try {
      do {
        pendingRef.current = false;
        const state = timerRef.current;
        // Arka planda (ör. Android'de sayaç adımı değişince) giden bildirim de "uygulamada değil" der.
        const away = AppState.currentState === 'background';
        sentStepRef.current = `${state.phase}:${state.session}`;
        try {
          apply(await sendFocusRoomHeartbeat(roomId, away ? { ...state, away: true } : state));
          if (!away) sentActive = true;
        } catch {
          // Ağ yoksa sayaç yine işler; bir sonraki bildirimde düzelir.
        }
      } while (pendingRef.current && mountedRef.current && modeRef.current === 'focus');
    } finally {
      inflightRef.current = false;
    }
    // Bu bildirim yoldayken uygulama arka plana geçtiyse sunucuya "away"den sonra varmış olabilir:
    // son sözü yeniden "away" söylesin.
    if (sentActive && AppState.currentState === 'background' && mountedRef.current && modeRef.current === 'focus') {
      beatAway();
    }
  }, [apply, beatAway, roomId]);

  const refresh = useCallback(async () => {
    if (!roomId) return null;
    try {
      const next = await getFocusRoom(roomId);
      apply(next);
      return next;
    } catch {
      return null;
    }
  }, [apply, roomId]);

  /* Odak ekranı: düzenli durum bildirimi (yalnızca uygulama öndeyken). */
  useEffect(() => {
    if (!roomId || mode !== 'focus') return;
    void beat();
    const id = setInterval(() => {
      if (AppState.currentState === 'active') void beat();
    }, HEARTBEAT_MS);
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'background') beatAway();
      else if (next === 'active') void beat();
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [beat, beatAway, mode, roomId]);

  /* Adım değişince (oturum → mola, duraklat, devam) beklemeden haber ver. */
  const stepKey = `${timer.phase}:${timer.session}`;
  useEffect(() => {
    if (!roomId || mode !== 'focus' || sentStepRef.current === stepKey) return;
    void beat();
  }, [beat, mode, roomId, stepKey]);

  /*
   * Sonuç ekranı: oda hemen tazelenir, sonra sonuç kesinleşene kadar (bonus
   * geldi, arkadaşı ayrıldı, oda kapandı) arkadaşın bitirmesi beklenir; en
   * fazla yarım saat.
   */
  const resultPending = room === null || duoOutcome(room, 'done').pending;
  const resultPendingRef = useRef(resultPending);
  useEffect(() => {
    resultPendingRef.current = resultPending;
  });
  useEffect(() => {
    if (!roomId || mode !== 'result') return;
    const startedAt = Date.now();
    void refresh();
    const id = setInterval(() => {
      if (Date.now() - startedAt > RESULT_POLL_MAX_MS) {
        clearInterval(id);
        return;
      }
      if (resultPendingRef.current && AppState.currentState === 'active') void refresh();
    }, RESULT_POLL_MS);
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active' && resultPendingRef.current) void refresh();
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [mode, refresh, roomId]);

  /* Baloncuk birkaç saniye sonra kaybolur. */
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(id);
  }, [toast]);

  const send = useCallback(
    async (kind: FocusRoomReactionKind) => {
      if (!roomId || cooldown) return;
      setCooldown(true);
      setLastSent(kind);
      setTimeout(() => {
        if (!mountedRef.current) return;
        setCooldown(false);
        setLastSent(null);
      }, REACTION_COOLDOWN_MS);
      try {
        apply(await sendFocusRoomReaction(roomId, kind));
        trackEvent('duo_reaction_sent', { kind });
      } catch {
        // Sınır ya da ağ hatası: tepki gitmedi, akış sürer.
      }
    },
    [apply, cooldown, roomId]
  );

  /** Planı yarıda bıraktı: arkadaşı "Ayrıldı" görür, bonus ikisine de verilmez. */
  const leave = useCallback(async () => {
    if (!roomId) return;
    try {
      apply(await leaveFocusRoom(roomId));
    } catch {}
  }, [apply, roomId]);

  /**
   * Plan bitti: son durum hemen bildirilir, oda güncel hâliyle döner.
   * Tamamlanma ve bonus sunucuda, son oturum kaydedilirken belirlenir.
   */
  const finish = useCallback(async () => {
    if (!roomId) return null;
    try {
      const next = await sendFocusRoomHeartbeat(roomId, {
        phase: 'done',
        session: timerRef.current.session,
        remainingSec: 0,
      });
      apply(next);
      return next;
    } catch {
      return refresh();
    }
  }, [apply, refresh, roomId]);

  return { room, toast, send, cooldown, lastSent, leave, finish, refresh };
}

export type FocusRoomController = ReturnType<typeof useFocusRoom>;
