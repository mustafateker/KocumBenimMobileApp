import type { CoachTone, MainDistraction, PeakWindow } from './student-mode';
import type { StudyPlanItem } from './study-plan';

/**
 * Backend API'sinin dondurdugu veri sekilleri — docs API_SPEC.md ile birebir.
 * Ogrenci arayuzunde ders secimi yok; soru ve odak oturumlarinda `subject` sunucu
 * tarafinda hep "Matematik". Gorevlerde dersi ve konuyu ogretmen panelden secer.
 */

export type Student = {
  id: number;
  role: 'student';
  email: string;
  name: string;
  surname: string | null;
  nickname: string | null;
  grade: string | null;
  parentEmail: string | null;
  teacherId: number | null;

  goal: string | null;
  career: string | null;
  targetHighSchool: string | null;
  targetUniversity: string | null;
  targetDepartment: string | null;
  dailyHours: string | null;
  disciplineMeaning: string[];
  commitmentDuration: string | null;
  motivationSources: string[];
  /** Her ders için öğrencinin okulda şu an geldiği son konu: { "Matematik": "Kareköklü İfadeler", ... } */
  curriculumProgress?: Record<string, string>;
  coachTone?: CoachTone | null;
  peakWindow?: PeakWindow | null;
  mainDistraction?: MainDistraction | null;
  locale?: string | null;
  coachNotes?: string[] | null;
  onboardingCompletedAt: string | null;
  /** İlk değer anı (ilk odak, ilk soru ya da ilk tamamlanan görev); null ise öğrenci henüz başlamadı. */
  firstValueAt?: string | null;

  xp: number;
  streak: number;
  lastActiveDate: string | null;
  lastStreakDate?: string | null;

  level?: number;
  levelTitle?: string;
  levelCharacter?: string;
  gamification?: {
    highestLevelReached?: number;
    decayStatus?: string;
    decayWarning?: string | null;
    shieldDaysLeft?: number;
    championShieldUntil?: string | null;
    dailyXp?: {
      date: string;
      total: number;
      pomodoro: number;
      tasks: number;
      questions: number;
      checkin: number;
      bonus: number;
    };
  };

  createdAt: string;
  updatedAt: string;
};

/**
 * Kısa "Ilk Kurulum"un gönderdiği temel bilgiler. Kayıtta sorulmayan alanlar boş
 * bırakılır; öğrenci onları uygulamada cevapladıkça `PATCH /me` ile dolar.
 */
export type OnboardingInput = {
  firstName: string;
  lastName: string;
  grade: string;
  dailyHours: string;
  goal?: string;
  career?: string;
  targetHighSchool?: string;
  targetUniversity?: string;
  targetDepartment?: string;
  disciplineMeaning?: string[];
  commitmentDuration?: string;
  motivation?: string[];
  curriculumProgress?: Record<string, string>;
  coachTone?: CoachTone;
  peakWindow?: PeakWindow;
  mainDistraction?: MainDistraction;
  locale?: string;
};

export type FocusFeedback = 'smooth' | 'hard' | 'distracted';

/** Kayıttan sonra tek tek sorulan profil cevapları (`PATCH /me`). */
export type ProfileAnswersInput = {
  goal?: string;
  career?: string;
  targetHighSchool?: string;
  targetUniversity?: string;
  targetDepartment?: string;
  dailyHours?: string;
  commitmentDuration?: string;
  disciplineMeaning?: string[];
  motivationSources?: string[];
  coachTone?: CoachTone;
  peakWindow?: PeakWindow;
  mainDistraction?: MainDistraction;
  locale?: string;
};

/** "Profilimi Düzenle": profil cevaplarına ek olarak İlk Kurulum'daki ad, soyad ve sınıf (`PATCH /me`). */
export type ProfileEditInput = ProfileAnswersInput & {
  firstName?: string;
  lastName?: string;
  grade?: string;
};

export type TaskCategory = 'question' | 'topic' | 'focus';

export type Task = {
  id: number;
  studentId: number;
  title: string;
  /** Ogretmenin sectigi ders; konu secilmeden atanan gorevlerde sunucunun varsayilani ("Matematik"). */
  subject: string;
  /** Konunun sinifi (1-12) ve mufredattaki adi; konu secilmeden atanan gorevlerde null. */
  grade: number | null;
  topic: string | null;
  /** Hedef; birimi gorev turune gore degisir (bkz. task-categories.ts `taskGoal`). */
  target: number;
  /** Dakika: soru cozmede istege bagli sure siniri, odakli calismada calisma suresi. */
  durationMinutes: number | null;
  category: TaskCategory;
  done: number;
  correctCount: number;
  wrongCount: number;
  dueDate: string;
  createdBy: number | string | null;
  completedAt: string | null;
  createdAt: string;
};

export type QuestionStatus = 'pending' | 'in_lesson' | 'answered';

/** Kanvas uzerinde tek bir cizim hareketi. */
type StrokeItem = {
  kind: 'stroke';
  /** SVG path verisi */
  d: string;
  color: string;
  width: number;
  /** Vurgulayici yari saydam ve kalin cizilir */
  highlight?: boolean;
};

/** Kanvasa birakilan not. Koordinatlar piksel uzayinda, w/h ile birlikte olcekli. */
type TextItem = {
  kind: 'text';
  x: number;
  y: number;
  text: string;
  color: string;
};

export type CanvasItem = StrokeItem | TextItem;

export type CanvasData = {
  w: number;
  h: number;
  items: CanvasItem[];
};

export type Question = {
  id: number;
  studentId: number;
  subject: string;
  imageUrl: string;
  strokes: CanvasData;
  note: string | null;
  status: QuestionStatus;
  teacherReply: string | null;
  teacherReplyImage?: string | null;
  replyImage?: string | null;
  solutionImage?: string | null;
  solutionImageUrl?: string | null;
  resolvedByStudent: boolean;
  createdAt: string;
  answeredAt: string | null;
};

/** `GET /questions/eta`: sorunun tahmini cevap süresi (son 30 günün medyanı). */
export type QuestionEta = {
  /** coach: öğrencinin koçu var; pool: koçu yok, soru ortak havuzda. */
  scope: 'coach' | 'pool';
  coachName: string | null;
  /** Yeterli veri yoksa null; istemci süre göstermez. */
  medianMinutes: number | null;
  sampleSize: number;
};

export type NotificationType =
  | 'task_assigned'
  | 'ai_task_assigned'
  | 'question_answered'
  | 'streak_reminder'
  | 'announcement'
  | 'lesson_scheduled'
  | 'lesson_updated'
  | 'lesson_cancelled'
  | 'pomodoro_reminder'
  | 'task_reminder'
  | 'mock_exam_reminder'
  | 'curriculum_reminder'
  | 'decay_warning';

export type AppNotification = {
  id: number;
  userId: number;
  type: NotificationType;
  title: string;
  body: string;
  relatedTaskId: number | null;
  relatedQuestionId: number | null;
  relatedLessonId: number | null;
  read: boolean;
  createdAt: string;
};

type LessonStatus = 'scheduled' | 'cancelled';

/** Ogretmenin ogrenciyle birebir yapacagi ozel ders — gorev takviminden ayri bir kavram. */
export type PrivateLesson = {
  id: number;
  studentId: number;
  teacherId: number;
  scheduledAt: string;
  durationMinutes: number;
  note: string | null;
  status: LessonStatus;
  createdAt: string;
  updatedAt: string;
};

/** GET /me/summary yaniti — Ana Sayfa/Gorevlerim/Profil ekranlarinin ozeti. */
export type StudentSummary = {
  todayMinutes: number;
  weekMinutes: number;
  tasksTotal: number;
  tasksDone: number;
  pendingQuestions: number;
  isActive: boolean;
};

export type TopicBreakdown = {
  title: string;
  correct: number;
  wrong: number;
  attempts: number;
};

/** Ders → konu kirilimindaki sayaclar (backend: modules/tasks/breakdown.py). */
type TopicCounts = {
  studyAssigned: number;
  studyCompleted: number;
  questionTasks: number;
  questionTasksCompleted: number;
  questionsAssigned: number;
  correct: number;
  wrong: number;
  /** Sonucu girilmis gorevlerde hedef - dogru - yanlis. */
  blank: number;
  /** Dogru/yanlis girilmeden tamamlanan soru gorevi sayisi. */
  unreportedTasks: number;
  /** correct + wrong + blank */
  solved: number;
  /** correct / solved; hic sonuc yoksa null. */
  successRate: number | null;
};

export type TopicReport = TopicCounts & { grade: number | null; topic: string; lastActivityAt: string | null };

type SubjectReport = TopicCounts & { subject: string; topics: TopicReport[] };

/** Basari orani esigin altinda kalan konu; en dusukten baslayarak gelir. */
type WeakTopic = {
  subject: string;
  grade: number | null;
  topic: string;
  correct: number;
  wrong: number;
  blank: number;
  solved: number;
  successRate: number;
};

export type StudentStats = {
  totalTasks: number;
  doneTasks: number;
  completionRate: number;
  currentStreak: number;
  last7Days: { day: string; minutes: number; tasksCompleted: number }[];
  byTopic: TopicBreakdown[];
  /** Tum gorevlerin ders → konu kirilimi; eski sunucu surumleri bu alanlari dondurmez. */
  subjects?: SubjectReport[];
  weakTopics?: WeakTopic[];
};

export type Preferences = {
  taskNotifs: boolean;
  streakNotifs: boolean;
  announcements: boolean;
  sound: boolean;
  haptics: boolean;
};

export type AiDailyRecommendation = {
  id: string;
  category: 'topic' | 'duration' | 'routine';
  badge: string;
  title: string;
  description: string;
  /** open_study_plan yalnızca uygulamanın kendi önerisinde (Çalışma Planım'a götürür). */
  actionType: 'assign_task' | 'start_focus' | 'open_tasks' | 'open_chat' | 'open_study_plan';
  actionLabel: string;
  subject?: string;
  topic?: string;
  recommendedMinutes?: number;
};

export type AiCoachContext = {
  student: {
    id: number;
    name: string;
    grade: string;
    gradeNumber: number;
    streak: number;
    xp?: number;
    targetMinutes: number;
    baseOnboardingMinutes?: number;
    recommendedTargetMinutes?: number;
    adjustmentType?: string;
    adjustmentReason?: string;
    goal?: string | null;
    career?: string | null;
    targetHighSchool?: string | null;
    targetUniversity?: string | null;
    targetDepartment?: string | null;
  };
  studyStats: {
    todayMinutes: number;
    yesterdayMinutes: number;
    avgDailyMinutes?: number;
    yesterdayStudied: boolean;
    todayStudied: boolean;
  };
  todayTasks?: {
    total: number;
    done: number;
    pending: number;
  };
  weakTopics: {
    subject: string;
    topic: string;
    correctCount?: number;
    wrongCount: number;
    totalSolved?: number;
    accuracyRate: number;
    severityLevel?: 'critical' | 'weak' | 'developing' | 'strong' | 'untested';
    severityLabel?: string;
    needsTopicStudy?: boolean;
  }[];
  questionPerformance?: {
    subject: string;
    topic: string;
    correctCount: number;
    wrongCount: number;
    totalSolved: number;
    accuracyRate: number;
    isWeak: boolean;
    severityLevel?: 'critical' | 'weak' | 'developing' | 'strong' | 'untested';
    severityLabel?: string;
    needsTopicStudy?: boolean;
  }[];
  dailySummary?: string;
  dailyRecommendations?: AiDailyRecommendation[];
  greeting: string;
  suggestedPrompts: {
    id: string;
    label: string;
    prompt: string;
  }[];
  geminiConfigured: boolean;
};

export type AiChatQuickOption = {
  label: string;
  value: string;
};

export type AiChatMessage = {
  id: string;
  role: 'student' | 'raccoon';
  text: string;
  timestamp: string;
  createdTasks?: Task[];
  createdPlanItems?: StudyPlanItem[];
  quickOptions?: AiChatQuickOption[];
  geminiUsed?: boolean;
};

export type AiChatResponse = {
  reply: string;
  createdTasks: Task[];
  geminiUsed: boolean;
};


// -----------------------------------------------------------------------------
// Beraber Odak (arkadaşla aynı planı aynı anda çalışma)
// -----------------------------------------------------------------------------

/** waiting: davet açık · active: ikisi de içeride · ended: bitti/kapandı · expired: davet süresi doldu. */
export type FocusRoomStatus = 'waiting' | 'active' | 'ended' | 'expired';

/** Katılımcının o anki durumu (arkadaşının kartında gösterilir). */
export type FocusRoomPhase = 'waiting' | 'work' | 'break' | 'paused' | 'done' | 'left';

export type FocusRoomReactionKind = 'super' | 'fire' | 'keepGoing';

export type FocusRoomPlan = {
  title: string;
  /** Her oturumun süresi (saniye), sırayla. */
  sessionSecs: number[];
  breakSec: number;
  labels: string[] | null;
  totalWorkSec: number;
};

/** Odadaki bir katılımcı. Arkadaşa yalnızca adı, seviyesi ve odak durumu gider. */
export type FocusRoomMember = {
  name: string;
  level: number;
  levelTitle: string;
  character: string;
  phase: FocusRoomPhase;
  session: number;
  /** Sunucu saatine göre şu an kalan süre (saniye). */
  remainingSec: number;
  /** Son 30 sn içinde haber verdi ve uygulamadan çıkmadı. */
  online: boolean;
  lastSeenSec: number;
  /** Planı sonuna kadar bitirdi (sunucu süreleri doğruladı). */
  completed: boolean;
  /** Planı yarıda bırakıp ayrıldı. */
  left: boolean;
  focusMinutes: number;
  /** Beraber bonusu verildiyse kazanılan XP (günlük sınır dolduysa 0). */
  bonusXp: number | null;
};

export type FocusRoomReaction = {
  id: number;
  fromMe: boolean;
  kind: FocusRoomReactionKind;
  at: string;
};

export type FocusRoom = {
  id: number;
  /** Yalnızca davet açıkken dolu. */
  code: string | null;
  status: FocusRoomStatus;
  isHost: boolean;
  plan: FocusRoomPlan;
  expiresAt: string | null;
  startedAt: string | null;
  me: FocusRoomMember | null;
  partner: FocusRoomMember | null;
  reactions: FocusRoomReaction[];
  /** İkisi de bitirdi, beraber bonusu dağıtıldı. */
  duoBonus: boolean;
  /** Bu iki arkadaşın beraber bonusu aldığı farklı gün sayısı. */
  togetherDays: number | null;
  serverTime: string;
};

export type FocusRoomInvite = {
  id: number;
  code: string;
  host: { name: string; level: number; levelTitle: string; character: string };
  plan: FocusRoomPlan;
  expiresAt: string | null;
};

export type FocusRoomPlanInput = {
  title: string;
  sessionSecs: number[];
  breakSec: number;
  labels?: string[];
};
