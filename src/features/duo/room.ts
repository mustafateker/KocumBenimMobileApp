/**
 * Beraber Odak: arkadaşla aynı planı aynı anda çalışma.
 *
 * Bu dosya yalnızca saf hesap içerir (ekran, ağ ve zamanlayıcı yok), böylece
 * test edilebilir. Kurallar sunucuyla aynıdır; XP'yi her zaman sunucu verir,
 * buradaki bonus hesabı yalnızca davet ekranında bilgi olarak gösterilir.
 */
import { formatPhaseDuration, formatTotalDuration, parseFocusPlan, sessionSec } from '@/features/focus/plan';
import type {
  FocusRoom,
  FocusRoomMember,
  FocusRoomPlan,
  FocusRoomPlanInput,
  FocusRoomReaction,
  FocusRoomReactionKind,
} from '@/lib/types';

export const ROOM_CODE_LENGTH = 6;
/** Durum bildirme aralığı (odak ekranı açıkken). */
export const HEARTBEAT_MS = 5000;
/** Davet bekleme ekranında odanın kontrol aralığı. */
export const INVITE_POLL_MS = 2500;
/** Sonuç ekranında arkadaşın bitirmesini bekleme aralığı ve en uzun süre. */
export const RESULT_POLL_MS = 5000;
export const RESULT_POLL_MAX_MS = 30 * 60 * 1000;
/** Sunucuyla aynı: aynı kişiden iki tepki arası en az bu kadar. */
export const REACTION_COOLDOWN_MS = 3000;

/** Sunucudaki beraber bonusu kuralının aynısı (yalnızca bilgi için). */
const DUO_MIN_MINUTES = 20;
const DUO_MINUTES_PER_XP = 15;
const DUO_BONUS_MIN = 2;
const DUO_BONUS_MAX = 5;

/** Yazılan kodu sadeleştirir: "kb7 q4-m" → "KB7Q4M". */
export function normalizeRoomCode(input: string): string {
  return input
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, ROOM_CODE_LENGTH);
}

/** İkisi de planı bitirirse sunucunun vereceği beraber bonusu. */
export function duoBonusXp(totalWorkSec: number): number {
  const minutes = Math.floor(Math.max(0, totalWorkSec) / 60);
  if (minutes < DUO_MIN_MINUTES) return 0;
  return Math.min(DUO_BONUS_MAX, Math.max(DUO_BONUS_MIN, Math.floor(minutes / DUO_MINUTES_PER_XP)));
}

/**
 * Odak ekranı parametrelerinden (Çalışma Planım kalemi ya da ana sayfa
 * ayarları) davetin planı. Odak ekranıyla aynı kurallarla okunur.
 */
export function roomPlanFromFocusParams(
  params: Record<string, string | undefined>,
  fallbackTitle = 'Pomodoro'
): FocusRoomPlanInput {
  const plan = parseFocusPlan(params);
  const sessionSecs = Array.from({ length: plan.sessions }, (_, i) => sessionSec(plan, i + 1));
  const title = (params.title ?? '').trim().slice(0, 80) || fallbackTitle;
  return {
    title,
    sessionSecs,
    breakSec: plan.sessions > 1 ? plan.breakSec : 0,
    ...(plan.sessionTitles ? { labels: plan.sessionTitles } : {}),
  };
}

/** Odadaki planı odak ekranının parametrelerine çevirir (iki taraf da aynı planı çalışır). */
export function roomFocusParams(
  room: { id: number; plan: FocusRoomPlan },
  extra: Record<string, string> = {}
): Record<string, string> {
  const secs = room.plan.sessionSecs;
  const params: Record<string, string> = {
    roomId: String(room.id),
    title: room.plan.title,
    seconds: String(secs[0]),
    sessions: String(secs.length),
  };
  if (secs.length > 1 && room.plan.breakSec > 0) params.breakSec = String(room.plan.breakSec);
  if (secs.some((sec) => sec !== secs[0])) params.durations = secs.join(',');
  if (room.plan.labels && room.plan.labels.length === secs.length) params.labels = room.plan.labels.join('|');
  return { ...params, ...extra };
}

function totalWorkSecOf(plan: Pick<FocusRoomPlan, 'sessionSecs'>): number {
  return plan.sessionSecs.reduce((sum, sec) => sum + sec, 0);
}

/** Kısa oturum özeti: "3 × 25 dk", "25 dk", "75 dk + 80 dk". */
export function shortSessions(plan: Pick<FocusRoomPlan, 'sessionSecs'>): string {
  const secs = plan.sessionSecs;
  if (secs.length <= 1) return formatPhaseDuration(secs[0] ?? 0);
  if (secs.every((sec) => sec === secs[0])) return `${secs.length} × ${formatPhaseDuration(secs[0])}`;
  return secs.map(formatPhaseDuration).join(' + ');
}

/** Plan satırları: "3 oturum × 25 dk" ve "Aralarda 5 dk mola". */
export function describeRoomPlan(plan: Pick<FocusRoomPlan, 'sessionSecs' | 'breakSec'>): {
  sessions: string;
  breaks: string | null;
  total: string;
} {
  const secs = plan.sessionSecs;
  const sessions =
    secs.length <= 1
      ? `Tek oturum · ${formatPhaseDuration(secs[0] ?? 0)}`
      : secs.every((sec) => sec === secs[0])
        ? `${secs.length} oturum × ${formatPhaseDuration(secs[0])}`
        : `${secs.length} oturum (${secs.map(formatPhaseDuration).join(' + ')})`;
  const breaks = secs.length > 1 && plan.breakSec > 0 ? `Aralarda ${formatPhaseDuration(plan.breakSec)} mola` : null;
  return { sessions, breaks, total: formatTotalDuration(totalWorkSecOf(plan)) };
}

/** Davet ekranında: bonus bilgisi ya da neden olmadığı. */
export function duoBonusNote(plan: Pick<FocusRoomPlan, 'sessionSecs'>): string {
  const bonus = duoBonusXp(totalWorkSecOf(plan));
  return bonus > 0
    ? `İkiniz de planı sonuna kadar bitirirseniz +${bonus} XP beraber bonusu`
    : 'Beraber bonusu 20 dakika ve üzeri planlarda verilir';
}

/** Paylaşılan mesaj: kod ve uygulamayı açan bağlantı. */
export function inviteMessage(code: string, title: string, link: string): string {
  return [
    `Koçum Benim'de benimle beraber çalışır mısın? "${title}" planını aynı anda çalışalım.`,
    '',
    `Davet kodum: ${code}`,
    link,
    '',
    "Bağlantıya dokun ya da uygulamada Koda katıl'a bu kodu yaz.",
  ].join('\n');
}

/** "16:05", saat geçerse "1:02:05". */
export function clock(totalSec: number): string {
  const total = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** "az önce", "2 dk önce", "1 sa önce". */
export function formatAgo(sec: number): string {
  if (sec < 60) return 'az önce';
  if (sec < 3600) return `${Math.floor(sec / 60)} dk önce`;
  return `${Math.floor(sec / 3600)} sa önce`;
}

export type MemberStatusKey = 'connecting' | 'waiting' | 'focus' | 'break' | 'paused' | 'done' | 'away' | 'left';

export type MemberStatus = {
  key: MemberStatusKey;
  title: string;
  detail: string;
  /** Şu anki oturumun ya da molanın ilerlemesi (0-1); yoksa null. */
  progress: number | null;
};

function sessionName(plan: Pick<FocusRoomPlan, 'sessionSecs' | 'labels'>, session: number): string {
  const label = plan.labels?.[session - 1];
  if (label) return label;
  return plan.sessionSecs.length > 1 ? `${session}. oturum` : 'Odak';
}

/**
 * Arkadaşın kartındaki durum: Odakta / Molada / Duraklattı / Bitirdi /
 * Uygulamadan çıktı / Ayrıldı. `meDone`: bu cihazdaki öğrenci planı bitirdi.
 */
export function memberStatus(
  member: FocusRoomMember | null | undefined,
  plan: Pick<FocusRoomPlan, 'sessionSecs' | 'labels' | 'breakSec'> | null | undefined,
  opts: { meDone?: boolean } = {}
): MemberStatus {
  if (!member || !plan) {
    return {
      key: 'connecting',
      title: 'Bağlanıyor…',
      detail: 'Arkadaşının durumu birazdan görünecek',
      progress: null,
    };
  }
  const sessions = plan.sessionSecs.length;
  if (member.left || member.phase === 'left') {
    return {
      key: 'left',
      title: 'Ayrıldı',
      detail: 'Planı yarıda bıraktı',
      progress: null,
    };
  }
  if (member.completed || member.phase === 'done') {
    const done = sessions > 1 ? `${sessions} oturumu tamamladı` : 'Planı tamamladı';
    return {
      key: 'done',
      title: 'Bitirdi',
      detail: opts.meDone ? done : `${done} · seni bekliyor`,
      progress: 1,
    };
  }
  if (!member.online) {
    return {
      key: 'away',
      title: 'Uygulamadan çıktı',
      detail: opts.meDone
        ? `Son görülme ${formatAgo(member.lastSeenSec)}`
        : `Son görülme ${formatAgo(member.lastSeenSec)} · senin sayacın devam ediyor`,
      progress: null,
    };
  }
  const session = Math.min(Math.max(1, member.session), Math.max(1, sessions));
  switch (member.phase) {
    case 'work': {
      const total = plan.sessionSecs[session - 1] ?? 0;
      return {
        key: 'focus',
        title: 'Odakta',
        detail: `${sessionName(plan, session)} · ${clock(member.remainingSec)} kaldı`,
        progress: total > 0 ? Math.min(1, Math.max(0, 1 - member.remainingSec / total)) : null,
      };
    }
    case 'break': {
      const next = session < sessions ? sessionName(plan, session + 1) : 'sıradaki oturum';
      return {
        key: 'break',
        title: 'Molada',
        detail: `${clock(member.remainingSec)} sonra ${next} başlıyor`,
        progress: plan.breakSec > 0 ? Math.min(1, Math.max(0, 1 - member.remainingSec / plan.breakSec)) : null,
      };
    }
    case 'paused':
      return {
        key: 'paused',
        title: 'Duraklattı',
        detail: sessions > 1 ? `${sessionName(plan, session)} sırasında kısa bir ara verdi` : 'Kısa bir ara verdi',
        progress: null,
      };
    default:
      return {
        key: 'waiting',
        title: 'Hazırlanıyor',
        detail: 'Birazdan başlıyor',
        progress: null,
      };
  }
}

export const REACTIONS: {
  kind: FocusRoomReactionKind;
  label: string;
  message: string;
}[] = [
  { kind: 'super', label: 'Süper', message: 'Süpersin!' },
  { kind: 'fire', label: 'Ateş', message: 'Ateş gibisin!' },
  { kind: 'keepGoing', label: 'Hadi devam!', message: 'Hadi devam!' },
];

export function reactionMessage(kind: FocusRoomReactionKind): string {
  return REACTIONS.find((r) => r.kind === kind)?.message ?? 'Hadi devam!';
}

export function latestReactionId(room: Pick<FocusRoom, 'reactions'> | null | undefined): number {
  return (room?.reactions ?? []).reduce((max, r) => Math.max(max, r.id), 0);
}

/** Arkadaşın gönderdiği, henüz gösterilmemiş tepkiler (eskiden yeniye). */
export function unseenPartnerReactions(
  room: Pick<FocusRoom, 'reactions'> | null | undefined,
  lastSeenId: number
): FocusRoomReaction[] {
  return (room?.reactions ?? []).filter((r) => !r.fromMe && r.id > lastSeenId);
}

export type DuoOutcome = {
  key: 'together' | 'waiting' | 'partnerLeft' | 'iLeft' | 'notCounted' | 'unknown';
  title: string;
  subtitle: string;
  /** Arkadaşın bitirmesi bekleniyor: sonuç ekranı odayı kontrol etmeye devam eder. */
  pending: boolean;
};

/** Sonuç ekranının başlığı: ikisi de bitirdi mi, biri ayrıldı mı, bonus geldi mi? */
export function duoOutcome(room: FocusRoom | null, myReason: 'done' | 'ended'): DuoOutcome {
  const name = room?.partner?.name ?? 'Arkadaşın';
  if (myReason === 'ended') {
    // Arkadaş benden önce ayrıldıysa bonus zaten onunla gitti; suçu kullanıcıya yükleme.
    return {
      key: 'iLeft',
      title: 'Odak süren kaydedildi',
      subtitle: room?.partner?.left
        ? `${name} planı yarıda bıraktığı için bu sefer beraber bonusu yok.`
        : 'Planı yarıda bıraktığın için bu sefer beraber bonusu yok.',
      pending: false,
    };
  }
  if (!room || !room.me) {
    return {
      key: 'unknown',
      title: 'Planını bitirdin!',
      subtitle: 'Arkadaşının durumu şu an alınamadı. Beraber bonusu gelirse XP’ne eklenir.',
      pending: false,
    };
  }
  if (room.duoBonus) {
    const bonus = room.me.bonusXp ?? 0;
    const subtitle =
      bonus > 0
        ? `${name} ile planı birlikte bitirdiniz.`
        : duoBonusXp(room.plan.totalWorkSec) === 0
          ? `${name} ile planı birlikte bitirdiniz. 20 dakikadan kısa planlarda beraber bonusu yok.`
          : `${name} ile planı birlikte bitirdiniz. Bugünkü beraber bonusu sınırına ulaştın.`;
    return {
      key: 'together',
      title: 'Beraber başardınız!',
      subtitle,
      pending: false,
    };
  }
  if (room.partner?.left) {
    return {
      key: 'partnerLeft',
      title: 'Planını bitirdin!',
      subtitle:
        duoBonusXp(room.plan.totalWorkSec) > 0
          ? `${name} planı yarıda bıraktı. Senin XP’n kaydedildi; beraber bonusu ikiniz de bitirince verilir.`
          : `${name} planı yarıda bıraktı. Senin XP’n kaydedildi.`,
      pending: false,
    };
  }
  if (!room.me.completed) {
    return {
      key: 'notCounted',
      title: 'Planını bitirdin!',
      subtitle: 'Oturumların tam kaydedilemediği için bu sefer beraber bonusu yok.',
      pending: false,
    };
  }
  if (room.partner && room.partner.phase === 'done' && !room.partner.completed) {
    // Arkadaşın son durumu "bitti" geldi ama oturumları tam kaydedilemedi.
    return {
      key: 'notCounted',
      title: 'Planını bitirdin!',
      subtitle: `${name} de bitirdi ama oturumları tam kaydedilemediği için bu sefer beraber bonusu yok.`,
      pending: false,
    };
  }
  const stillOpen = room.status === 'active';
  const partnerAway = Boolean(room.partner && !room.partner.online);
  // 20 dakikadan kısa planlarda bonus yok: beklerken bonus vaat etme.
  const bonusPossible = duoBonusXp(room.plan.totalWorkSec) > 0;
  const subtitle = !stillOpen
    ? bonusPossible
      ? `${name} planı bitirmedi, bu sefer beraber bonusu yok.`
      : `${name} bu sefer planı bitirmedi.`
    : partnerAway
      ? bonusPossible
        ? `${name} şu an uygulamada değil. O da planı bitirirse beraber bonusu ikinize de gelir.`
        : `${name} şu an uygulamada değil. O da bitirirse planı beraber tamamlamış olacaksınız.`
      : bonusPossible
        ? `${name} hâlâ çalışıyor. O da bitirince beraber bonusu ikinize de gelir.`
        : `${name} hâlâ çalışıyor. O da bitirince planı beraber tamamlamış olacaksınız.`;
  return { key: 'waiting', title: 'Sen bitirdin!', subtitle, pending: stillOpen };
}
