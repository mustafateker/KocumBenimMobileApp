import { buildPlanFormOptions } from '@/features/study-plan/plan-options';
import { syncStudyPlanReminders } from '@/features/study-plan/plan-reminders';
import { suggestSessionTechnique } from '@/features/study-plan/session-technique';
import { fmt, getActiveLocale, getDict } from '@/i18n';
import { generateAiStudyPlan } from '@/lib/api';
import { STUDY_PLAN_NOTIFICATION_TYPE } from '@/lib/notification-route';
import { canScheduleLocalNotifications } from '@/lib/routine-reminders';
import { isNoExamStudent } from '@/lib/student-mode';
import {
  addDaysToKey,
  createPlanItem,
  dailyStudyMinutes,
  formatMinutes,
  loadStudyPlan,
  nextColorIndex,
  planItemFocusMinutes,
  saveStudyPlan,
  toDateKey,
  type PlanDraft,
  type PlanKind,
  type StudyPlanItem,
} from '@/lib/study-plan';
import type { AiChatQuickOption, Student } from '@/lib/types';
import { guessYksAlan, isYksStudent, loadYksProgress } from '@/lib/yks-curriculum';

export type PlannerDraftState = {
  step: 'ask_topics_and_weaknesses' | 'ask_days_and_time';
  days?: number;
  dailyMinutes?: number;
  focusSubjects?: string[];
  preferredKinds?: PlanKind[];
  weaknessNote?: string;
};

export type PlannerStepResult =
  | {
      status: 'question';
      nextState: PlannerDraftState;
      questionText: string;
      quickOptions: AiChatQuickOption[];
    }
  | {
      status: 'ready';
      params: {
        days: number;
        dailyMinutes: number;
        focusSubjects: string[];
        preferredKinds: PlanKind[];
        note?: string;
      };
    }
  | {
      status: 'cancelled';
      replyText: string;
    };

function foldTr(text: string): string {
  return text
    .toLowerCase()
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c');
}

/** Kullanıcının Çalışma Planım oluşturma / ödev atama niyetini algılar. */
export function isStudyPlanRequest(text: string): boolean {
  const f = foldTr(text.trim());
  if (
    f.includes('odevlerim neler') ||
    f.includes('gorevlerim neler') ||
    f.includes('suremi degerlendir') ||
    f.includes('soru analizlerim')
  ) {
    return false;
  }

  const triggers = [
    'calisma plani',
    'odak plani',
    'plan olustur',
    'plan yap',
    'plan hazirla',
    'planla',
    'program olustur',
    'program yap',
    'program hazirla',
    '2 gunluk',
    'iki gunluk',
    'bugun ve yarin',
    'odev ata',
    'gorev ata',
    'odev olustur',
    'gorev olustur',
    'oturum planla',
    // Multi-language plan triggers
    'focus plan',
    'study plan',
    '2-day',
    'fokusplan',
    'lernplan',
    '2-tage',
    'plan de',
    'piano di',
    'plano de',
    'план',
    'plan skupienia',
    'plan soustredeni',
    'plán soustředění',
    '集中プラン',
    '집중 플랜',
  ];
  return triggers.some((t) => f.includes(t));
}

function isCancelText(text: string): boolean {
  const f = foldTr(text.trim());
  return [
    'iptal',
    'vazgec',
    'vazgectim',
    'iptal et',
    'cancel',
    'abbrechen',
    'annuler',
    'cancelar',
    'annulla',
    'отмена',
    'anuluj',
    'zrusit',
    'キャンセル',
    '취소',
  ].includes(f);
}

function parseDaysFromText(text: string): number | undefined {
  const f = foldTr(text);
  if (
    f.includes('bugun ve yarin') ||
    f.includes('ertesi gun') ||
    f.includes('iki gun') ||
    f.includes('today & tomorrow') ||
    f.includes('today and tomorrow') ||
    f.includes('heute & morgen') ||
    f.includes('hoy y manana') ||
    f.includes('oggi e domani') ||
    f.includes('hoje e amanha') ||
    f.includes('сегодня и завтра') ||
    f.includes('今日と明日') ||
    f.includes('오늘 & 내일') ||
    /\b2\s*(?:gun|day|days|tage|jours|dias|giorni|дн|dni|dny)/.test(f) ||
    text.includes('2日間') ||
    text.includes('2일')
  ) {
    return 2;
  }
  if (
    f.includes('sadece bugun') ||
    f.includes('yalnizca bugun') ||
    f.includes('bir gun') ||
    f.includes('today only') ||
    f.includes('nur heute') ||
    f.includes('solo hoy') ||
    f.includes('solo oggi') ||
    f.includes('so hoje') ||
    f.includes('только сегодня') ||
    f.includes('tylko dzis') ||
    f.includes('jen dnes') ||
    text.includes('今日だけ') ||
    text.includes('오늘만') ||
    /\b1\s*(?:gun|day|tag|jour|dia|giorno|день|dzien|den)/.test(f)
  ) {
    return 1;
  }
  if (
    f.includes('uc gun') ||
    /\b3\s*(?:gun|day|days|tage|jours|dias|giorni|дн|dni|dny)/.test(f) ||
    text.includes('3日間') ||
    text.includes('3일')
  ) {
    return 3;
  }
  const numMatch = f.match(/\b([1-7])\s*(?:gun|day|days|tage|jours|dias|giorni|дн|dni|dny)/);
  if (numMatch) return Math.max(1, Math.min(7, parseInt(numMatch[1], 10)));
  return undefined;
}

function parseMinutesFromText(text: string): number | undefined {
  const f = foldTr(text);
  const hourAndMin = f.match(/(\d+(?:[.,]\d+)?)\s*(?:sa(?:at)?|h|hr|std)\s*(\d+)\s*(?:dk|dakika|min|m|мин)/);
  if (hourAndMin) {
    const h = parseFloat(hourAndMin[1].replace(',', '.'));
    const m = parseInt(hourAndMin[2], 10);
    if (!Number.isNaN(h) && !Number.isNaN(m)) {
      return Math.max(25, Math.min(360, Math.round(h * 60 + m)));
    }
  }
  const hourOnly = f.match(/(\d+(?:[.,]\d+)?)\s*(?:sa(?:at)?|hr|hours|hour|std|時間|시간|\bh\b)/);
  if (hourOnly) {
    const h = parseFloat(hourOnly[1].replace(',', '.'));
    if (!Number.isNaN(h) && h > 0) {
      return Math.max(25, Math.min(360, Math.round(h * 60)));
    }
  }
  const minOnly = f.match(/(\d+)\s*(?:dk|dakika|min|мин|分|분)/);
  if (minOnly) {
    const m = parseInt(minOnly[1], 10);
    if (!Number.isNaN(m) && m >= 15) {
      return Math.max(25, Math.min(360, m));
    }
  }
  return undefined;
}

function parseSubjectsAndKinds(
  text: string,
  availableLabels: string[],
  noExam: boolean
): { subjects: string[]; kinds: PlanKind[]; explicitlyAuto: boolean } {
  const f = foldTr(text);
  const explicitlyAuto =
    f.includes('sen sec') ||
    f.includes('eksiklerime gore') ||
    f.includes('fark etmez') ||
    f.includes('otomatik') ||
    f.includes('dengeli') ||
    f.includes('kendin sec');

  const kinds: PlanKind[] = [];
  if (noExam) {
    kinds.push('pomodoro');
  } else {
    if (f.includes('konu') || f.includes('eksik') || f.includes('zorlan')) kinds.push('konu');
    if (f.includes('soru') || f.includes('test') || f.includes('pratik')) kinds.push('soru');
    if (f.includes('deneme')) kinds.push('deneme');
    if (f.includes('pomodoro') || f.includes('kisisel')) kinds.push('pomodoro');
  }

  const subjects: string[] = [];
  if (!noExam) {
    for (const label of availableLabels) {
      const fl = foldTr(label);
      const shortWord = fl.replace(/^(tyt|ayt)\s+/, '');
      if (f.includes(fl) || (shortWord.length >= 3 && f.includes(shortWord))) {
        if (!subjects.includes(label)) subjects.push(label);
      }
    }
  }

  return { subjects, kinds, explicitlyAuto };
}

function isInstantAutoPlanText(text: string): boolean {
  const f = foldTr(text);
  return (
    f.includes('kocuma birak') ||
    f.includes('sana birak') ||
    f.includes('hemen olustur') ||
    f.includes('leave it to kocum') ||
    f.includes('create now') ||
    f.includes('kocum uberlassen') ||
    f.includes('laisser a kocum') ||
    f.includes('dejarlo a kocum') ||
    f.includes('lascia fare a kocum') ||
    f.includes('deixar com o kocum') ||
    f.includes('kocumにおまかせ') ||
    f.includes('kocum에게 맡기')
  );
}

function buildTopicAndWeaknessOptions(
  availableLabels: string[],
  noExam: boolean,
  hasExams: boolean,
  weakTopicHint?: { subject: string; topic: string } | null
): AiChatQuickOption[] {
  const dict = getDict(getActiveLocale());
  const firstAuto: AiChatQuickOption = {
    label: dict.coach.leaveToKocumChip,
    value: dict.coach.leaveToKocumValue,
  };

  if (noExam) {
    return [
      firstAuto,
      { label: dict.coach.shortSessionsChip, value: `${dict.coach.shortSessionsChip} (25 min)` },
      { label: dict.coach.deepSessionsChip, value: `${dict.coach.deepSessionsChip} (45 min)` },
    ];
  }
  const opts: AiChatQuickOption[] = [firstAuto];
  if (weakTopicHint) {
    opts.push({
      label: `${weakTopicHint.subject}: ${weakTopicHint.topic}`,
      value: `${weakTopicHint.subject} dersinde ${weakTopicHint.topic} konusunda eksiğim var, ona ağırlık verelim`,
    });
  }
  if (availableLabels.length >= 2) {
    const pair = `${availableLabels[0]} ve ${availableLabels[1]}`;
    opts.push({ label: `${pair} ağırlıklı`, value: `${pair} derslerinde eksiklerim var, konu ve soru çalışmak istiyorum` });
  }
  opts.push({
    label: 'Karma soru çözümü',
    value: 'Konu tekrarı yerine karma soru çözümü yapmak istiyorum',
  });
  if (hasExams) {
    opts.push({ label: 'Deneme + eksik konu', value: 'Bir deneme ve eksik konularımdan çalışma ekle' });
  }
  return opts;
}

function buildDaysTimeOptions(defaultMinutes: number): AiChatQuickOption[] {
  const dict = getDict(getActiveLocale());
  const m = Math.max(30, Math.min(240, Math.round(defaultMinutes / 15) * 15));
  const higher = Math.min(240, m + 30);
  const lower = Math.max(45, m - 30);
  const opts: AiChatQuickOption[] = [
    {
      label: fmt(dict.coach.todayTomorrowChip, { dur: formatMinutes(m) }),
      value: `${fmt(dict.coach.todayTomorrowChip, { dur: `${m} min` })} (2 days, ${m} min)`,
    },
  ];
  if (higher !== m) {
    opts.push({
      label: fmt(dict.coach.todayTomorrowChip, { dur: formatMinutes(higher) }),
      value: `${fmt(dict.coach.todayTomorrowChip, { dur: `${higher} min` })} (2 days, ${higher} min)`,
    });
  }
  if (lower !== m) {
    opts.push({
      label: fmt(dict.coach.todayTomorrowChip, { dur: formatMinutes(lower) }),
      value: `${fmt(dict.coach.todayTomorrowChip, { dur: `${lower} min` })} (2 days, ${lower} min)`,
    });
  }
  opts.push({
    label: fmt(dict.coach.todayOnlyChip, { dur: formatMinutes(m) }),
    value: `${fmt(dict.coach.todayOnlyChip, { dur: `${m} min` })} (1 day, ${m} min)`,
  });
  opts.push({
    label: fmt(dict.coach.threeDaysChip, { dur: formatMinutes(m) }),
    value: `${fmt(dict.coach.threeDaysChip, { dur: `${m} min` })} (3 days, ${m} min)`,
  });
  return opts;
}

/**
 * Kullanıcıyla akıllı ve doğal bir sohbet akışıyla Çalışma Planım alanlarını toplar:
 *  1. Bugün ne çalışmak istersin, hangi konularda eksiklerin oluyor?
 *  2. Hangi günler için ve günde toplam kaç dakika çalışabilirsin?
 */
export function startOrAdvancePlanner(
  inputText: string,
  currentState: PlannerDraftState | null,
  student: Student,
  recommendedDailyMinutes?: number,
  weakTopicHint?: { subject: string; topic: string } | null
): PlannerStepResult {
  const dict = getDict(getActiveLocale());
  if (currentState && isCancelText(inputText)) {
    return {
      status: 'cancelled',
      replyText: dict.coach.cancelledReply,
    };
  }

  const noExam = isNoExamStudent(student.grade);
  const alan = guessYksAlan(student) ?? 'sayisal';
  const formOptions = buildPlanFormOptions(student.grade, alan);
  const availableLabels = formOptions.subjectGroups.flatMap((g) => g.options.map((o) => o.label));
  const defaultMinutes = recommendedDailyMinutes ?? dailyStudyMinutes(student.dailyHours);

  const parsedDays = parseDaysFromText(inputText);
  const parsedMinutes = parseMinutesFromText(inputText);
  const { subjects, kinds, explicitlyAuto } = parseSubjectsAndKinds(inputText, availableLabels, noExam);

  // "Koçum'a Bırak (Hemen oluştur)" seçildiyse ek soru sormadan anında planı kur!
  if (isInstantAutoPlanText(inputText)) {
    return {
      status: 'ready',
      params: {
        days: parsedDays ?? currentState?.days ?? 2,
        dailyMinutes: parsedMinutes ?? currentState?.dailyMinutes ?? defaultMinutes,
        focusSubjects: currentState?.focusSubjects ?? [],
        preferredKinds: currentState?.preferredKinds ?? (noExam ? ['pomodoro'] : ['konu', 'soru']),
        note: currentState?.weaknessNote || student.goal || undefined,
      },
    };
  }

  // İlk tetikleme: önce "bugün ne çalışmak istersin, hangi konuda eksiklerin oluyor?" diye sor
  if (!currentState) {
    const hasTopicOrSubjectInFirstMsg = subjects.length > 0 || explicitlyAuto;
    const next: PlannerDraftState = {
      step: 'ask_topics_and_weaknesses',
      days: parsedDays,
      dailyMinutes: parsedMinutes,
      focusSubjects: subjects.length > 0 ? subjects : undefined,
      preferredKinds: kinds.length > 0 ? kinds : undefined,
      weaknessNote: hasTopicOrSubjectInFirstMsg ? inputText.trim() : undefined,
    };

    if (hasTopicOrSubjectInFirstMsg) {
      if (next.days && next.dailyMinutes) {
        return {
          status: 'ready',
          params: {
            days: next.days,
            dailyMinutes: next.dailyMinutes,
            focusSubjects: next.focusSubjects ?? [],
            preferredKinds: next.preferredKinds ?? (noExam ? ['pomodoro'] : ['konu', 'soru']),
            note: next.weaknessNote,
          },
        };
      }
      return {
        status: 'question',
        nextState: { ...next, step: 'ask_days_and_time' },
        questionText: fmt(dict.coach.askDaysTimeQuestion, { goal: formatMinutes(defaultMinutes) }),
        quickOptions: buildDaysTimeOptions(defaultMinutes),
      };
    }

    return {
      status: 'question',
      nextState: next,
      questionText: noExam ? dict.coach.askFocusQuestion : dict.coach.askExamQuestion,
      quickOptions: buildTopicAndWeaknessOptions(
        availableLabels,
        noExam,
        formOptions.examChoices.length > 0,
        weakTopicHint
      ),
    };
  }

  // Adım 1 cevabı: ne çalışmak istediği & eksik hissettiği konular
  if (currentState.step === 'ask_topics_and_weaknesses') {
    const mergedDays = parsedDays ?? currentState.days;
    const mergedMinutes = parsedMinutes ?? currentState.dailyMinutes;
    const mergedSubjects = explicitlyAuto
      ? []
      : subjects.length > 0
        ? subjects
        : (currentState.focusSubjects ?? []);
    const mergedKinds: PlanKind[] =
      kinds.length > 0
        ? kinds
        : (currentState.preferredKinds ?? (noExam ? ['pomodoro'] : ['konu', 'soru']));
    const weaknessNote = inputText.trim();

    if (mergedDays && mergedMinutes) {
      return {
        status: 'ready',
        params: {
          days: mergedDays,
          dailyMinutes: mergedMinutes,
          focusSubjects: mergedSubjects,
          preferredKinds: mergedKinds,
          note: weaknessNote,
        },
      };
    }

    return {
      status: 'question',
      nextState: {
        step: 'ask_days_and_time',
        days: mergedDays,
        dailyMinutes: mergedMinutes,
        focusSubjects: mergedSubjects,
        preferredKinds: mergedKinds,
        weaknessNote,
      },
      questionText: fmt(dict.coach.askDaysTimeQuestion, { goal: formatMinutes(defaultMinutes) }),
      quickOptions: buildDaysTimeOptions(defaultMinutes),
    };
  }

  // Adım 2 cevabı: gün sayısı & günlük çalışma süresi
  const finalDays = parsedDays ?? currentState.days ?? 2;
  const finalMinutes = parsedMinutes ?? currentState.dailyMinutes ?? defaultMinutes;
  const finalSubjects =
    subjects.length > 0 ? subjects : (currentState.focusSubjects ?? []);
  const finalKinds: PlanKind[] =
    kinds.length > 0
      ? kinds
      : (currentState.preferredKinds ?? (noExam ? ['pomodoro'] : ['konu', 'soru']));

  return {
    status: 'ready',
    params: {
      days: finalDays,
      dailyMinutes: finalMinutes,
      focusSubjects: finalSubjects,
      preferredKinds: finalKinds,
      note: currentState.weaknessNote || inputText.trim(),
    },
  };
}

/** Sunucuya erişilemezse cihazda geçerli Çalışma Planım öğeleri üretir. */
function buildOfflineFallbackDrafts(
  startDate: string,
  days: number,
  dailyMinutes: number,
  availableSubjects: { label: string; topics: string[] }[],
  preferredKinds: PlanKind[],
  noExam: boolean,
  note?: string
): PlanDraft[] {
  const drafts: PlanDraft[] = [];
  const kinds: PlanKind[] = preferredKinds.length > 0 ? preferredKinds : noExam ? ['pomodoro'] : ['konu', 'soru'];

  for (let d = 0; d < days; d++) {
    const date = addDaysToKey(startDate, d);
    if (noExam || availableSubjects.length === 0) {
      const tech = suggestSessionTechnique(dailyMinutes, 'pomodoro');
      drafts.push({
        date,
        kind: 'pomodoro',
        subject: null,
        topic: null,
        mixed: false,
        exam: null,
        note: note?.slice(0, 120) || 'Odaklı kişisel çalışma bloğu',
        time: null,
        durationMinutes: tech.sessionMinutes,
        sessions: tech.sessions,
        breakMinutes: tech.breakMinutes,
      });
      continue;
    }

    const blocks = dailyMinutes >= 75 ? 2 : 1;
    const perBlock = Math.max(25, Math.round(dailyMinutes / blocks / 5) * 5);
    for (let b = 0; b < blocks; b++) {
      const kind = kinds[(d + b) % kinds.length] === 'deneme' ? 'soru' : kinds[(d + b) % kinds.length];
      const subj = availableSubjects[(d * 2 + b) % availableSubjects.length];
      const topic = subj.topics[0] ?? 'Genel Tekrar';
      const tech = suggestSessionTechnique(perBlock, kind);
      drafts.push({
        date,
        kind,
        subject: kind === 'pomodoro' ? null : subj.label,
        topic: kind === 'pomodoro' ? null : topic,
        mixed: false,
        exam: null,
        note: kind === 'konu' ? `${topic} konu özeti` : `${topic} soru çözümü`,
        time: null,
        durationMinutes: tech.sessionMinutes,
        sessions: tech.sessions,
        breakMinutes: tech.breakMinutes,
      });
    }
  }
  return drafts;
}

/**
 * Backend'den Gemini destekli planı üretir, Çalışma Planım'a ilgili günlere kaydeder
 * ve hem yerel bildirim hem de günlük hatırlatmaları tetikler.
 */
export async function executeAiStudyPlan(
  student: Student,
  params: {
    days: number;
    dailyMinutes: number;
    focusSubjects: string[];
    preferredKinds: PlanKind[];
    note?: string;
  }
): Promise<{
  summary: string;
  addedItems: StudyPlanItem[];
  geminiUsed: boolean;
}> {
  const startDate = toDateKey(new Date());
  const noExam = isNoExamStudent(student.grade);
  const isYks = isYksStudent(student.grade);
  const [existingPlan, yksProgress] = await Promise.all([
    loadStudyPlan(student.id),
    isYks ? loadYksProgress(student.id) : Promise.resolve(null),
  ]);
  const alan = yksProgress?.alan ?? guessYksAlan(student) ?? 'sayisal';
  const formOptions = buildPlanFormOptions(student.grade, alan);
  const availableSubjects = formOptions.subjectGroups.flatMap((g) => g.options);

  const existingPlannedByDate: Record<string, number> = {};
  for (let i = 0; i < params.days; i++) {
    const key = addDaysToKey(startDate, i);
    existingPlannedByDate[key] = existingPlan
      .filter((item) => item.date === key && !item.done)
      .reduce((sum, item) => sum + planItemFocusMinutes(item), 0);
  }

  let drafts: PlanDraft[] = [];
  let summary = '';
  let geminiUsed = false;

  try {
    const res = await generateAiStudyPlan({
      startDate,
      days: params.days,
      dailyMinutes: params.dailyMinutes,
      focusSubjects: params.focusSubjects,
      preferredKinds: params.preferredKinds,
      note: params.note,
      availableSubjects,
      allowedExams: formOptions.examChoices,
      existingPlannedByDate,
      noExam,
    });
    if (res && Array.isArray(res.items) && res.items.length > 0) {
      drafts = res.items;
      summary = res.summary || '';
      geminiUsed = Boolean(res.geminiUsed);
    }
  } catch {
    // Ağ hatasında yerel yedek plan oluştur
  }

  if (drafts.length === 0) {
    drafts = buildOfflineFallbackDrafts(
      startDate,
      params.days,
      params.dailyMinutes,
      availableSubjects,
      params.preferredKinds,
      noExam,
      params.note
    );
  }

  let workingList = [...existingPlan];
  const addedItems: StudyPlanItem[] = [];
  for (const draft of drafts) {
    const colorIdx = nextColorIndex(workingList, draft.date);
    const created = createPlanItem(draft, colorIdx);
    workingList = [...workingList, created];
    addedItems.push(created);
  }

  await saveStudyPlan(workingList, student.id);
  await syncStudyPlanReminders(workingList);

  if (canScheduleLocalNotifications()) {
    import('expo-notifications')
      .then((Notifications) =>
        Notifications.scheduleNotificationAsync({
          content: {
            title: 'Koçum çalışma planını hazırladı',
            body: `Önümüzdeki ${params.days} gün için ${addedItems.length} çalışma bloğu Çalışma Planım takvimine eklendi.`,
            data: { type: STUDY_PLAN_NOTIFICATION_TYPE },
            sound: true,
          },
          trigger: null,
        })
      )
      .catch(() => {});
  }

  if (!summary) {
    const name = student.nickname ?? student.name.split(' ')[0];
    summary = `${name}, önümüzdeki ${params.days} gün için günlük ${formatMinutes(params.dailyMinutes)} hedefine uygun ${addedItems.length} çalışma bloğunu Çalışma Planım ekranına ekledim.`;
  }

  return { summary, addedItems, geminiUsed };
}
