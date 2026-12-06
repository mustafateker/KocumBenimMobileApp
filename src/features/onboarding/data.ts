import type { Ionicons } from '@expo/vector-icons';

import type { MascotMood } from '@/components/mascot';
import { OnboardingPalette } from '@/theme/tokens';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export type StepKey =
  | 'welcome'
  | 'name'
  | 'grade'
  | 'focusPurpose'
  | 'coachTone'
  | 'currentTopics'
  | 'yksTopics'
  | 'goal'
  | 'career'
  | 'highSchool'
  | 'university'
  | 'department'
  | 'dailyHours'
  | 'disciplineMeaning'
  | 'commitmentDuration'
  | 'motivation';

/**
 * Kayıtta sorulan kısa sihirbaz: yalnızca uygulamanın çalışması için gerekenler
 * (ad, sınıf, günlük süre). Geri kalanı uygulama açıldıkça tek tek sorulur.
 */
export const INITIAL_STEPS: StepKey[] = ['welcome', 'name', 'grade', 'dailyHours'];

/** Kayıttan sonra sorulan profil soruları (bkz. profile-questions.ts). */
export type ProfileQuestionKey = Exclude<StepKey, 'welcome' | 'name' | 'grade' | 'focusPurpose' | 'coachTone' | 'dailyHours'>;

/** Profil sorularının soruluş sırası; sınıfa uymayanlar atlanır. */
export const PROFILE_QUESTION_STEPS: ProfileQuestionKey[] = [
  'yksTopics',
  'currentTopics',
  'goal',
  'highSchool',
  'university',
  'department',
  'career',
  'disciplineMeaning',
  'motivation',
  'commitmentDuration',
];

export const STEP_META: Record<
  StepKey,
  {
    icon: IconName;
    color: string;
    title: string;
    /** Maskotun konusma balonuna dusen metin. */
    subtitle: string;
    /** Maskotun o adimdaki ifadesi. */
    mood: MascotMood;
    /** Buyuk maskotlu karsilama duzeni — yalnizca acilis adimlarinda. */
    hero?: boolean;
  }
> = {
  welcome: {
    icon: 'hand-left',
    color: OnboardingPalette.accent,
    title: 'Hadi seni tanıyalım!',
    subtitle: 'Bu yolculukta seni daha iyi tanımak istiyoruz.',
    mood: 'wink',
    hero: true,
  },
  name: {
    icon: 'person',
    color: OnboardingPalette.accent,
    title: 'Adın ne?',
    subtitle: 'Sana nasıl hitap etmemizi istersin?',
    mood: 'happy',
    hero: true,
  },
  grade: {
    icon: 'school',
    color: OnboardingPalette.accent,
    title: 'Hangi sınıftasın?',
    subtitle: 'Sana uygun programı kuralım. Mezunsan ya da bir sınava hazırlanmıyorsan aşağıdan seç.',
    mood: 'happy',
  },
  focusPurpose: {
    icon: 'compass',
    color: OnboardingPalette.accent,
    title: 'Birlikte neye odaklanalım?',
    subtitle: 'Bana neyin peşinde olduğunu söyle, programını ona göre kurayım. İstediğin zaman değiştirebilirsin.',
    mood: 'happy',
  },
  coachTone: {
    icon: 'chatbubbles',
    color: OnboardingPalette.accent,
    title: 'Sana nasıl eşlik edeyim?',
    subtitle: 'Sana en iyi gelen üslubu seç, sohbetlerimizi ve hatırlatmalarımı buna göre ayarlayayım.',
    mood: 'wink',
  },
  currentTopics: {
    icon: 'book',
    color: OnboardingPalette.accent,
    title: 'Şu an okulda hangi konudasın?',
    subtitle: 'Türkiye Yüzyılı Maarif Modeli derslerinde geldiğin son konuyu seç; işlenmeyen konulardan ödev atamayalım.',
    mood: 'think',
  },
  yksTopics: {
    icon: 'ribbon',
    color: OnboardingPalette.accent,
    title: 'TYT ve AYT’de hangi konuları bitirdin?',
    subtitle: 'Bitirdiğin konulara dokun, yeşil tik alsın. İstersen boş geçip sonra Derslerim’den işaretleyebilirsin.',
    mood: 'think',
  },
  goal: {
    icon: 'trophy',
    color: OnboardingPalette.accent,
    title: 'En büyük hedefin ne?',
    subtitle: 'Bu hedef, seni motive edecek pusulan olacak.',
    mood: 'cheer',
  },
  career: {
    icon: 'briefcase',
    color: OnboardingPalette.accent,
    title: 'İlerde hangi mesleği seçmek istiyorsun?',
    subtitle: 'Hayalindeki mesleği seç ya da yazabilirsin.',
    mood: 'think',
  },
  highSchool: {
    icon: 'business',
    color: OnboardingPalette.accent,
    title: 'Hangi lisede okumak istiyorsun?',
    subtitle: 'Hedeflediğin lise seni bir adım öne taşır.',
    mood: 'think',
  },
  university: {
    icon: 'library',
    color: OnboardingPalette.accent,
    title: 'Hangi üniversitede okumak istiyorsun?',
    subtitle: 'Hayalindeki üniversiteyi seç ya da yaz.',
    mood: 'think',
  },
  department: {
    icon: 'book',
    color: OnboardingPalette.accent,
    title: 'Hangi bölümü hedefliyorsun?',
    subtitle: 'İlgilendiğin bölümü seç ya da yazabilirsin.',
    mood: 'think',
  },
  dailyHours: {
    icon: 'time',
    color: OnboardingPalette.accent,
    title: 'Günlük kaç saat çalışabilirsin?',
    subtitle: 'Günlük düzenine gerçekten uyan süreyi seç.',
    mood: 'happy',
  },
  disciplineMeaning: {
    icon: 'shield-checkmark',
    color: OnboardingPalette.accent,
    title: 'Disiplin senin için ne ifade ediyor?',
    subtitle: 'Sana uyan birden fazla seçeneği işaretleyebilirsin.',
    mood: 'think',
  },
  commitmentDuration: {
    icon: 'calendar',
    color: OnboardingPalette.accent,
    title: 'Bu çalışma düzenini ne kadar sürdürebilirsin?',
    subtitle: 'Sürdürülebilir bir hedef, güçlü bir başlangıçtır.',
    mood: 'happy',
  },
  motivation: {
    icon: 'star',
    color: OnboardingPalette.accent,
    title: 'Motivasyon kaynağın nedir?',
    subtitle: 'Seni motive eden şeyleri seçebilirsin.',
    mood: 'cheer',
  },
};

/**
 * Ilerlemeye gore degisen tesvik metni — sihirbazin ustunde durur, kullanici
 * kac adim kaldigini hissetsin diye. `ratio` 0-1 arasi.
 */
export function progressCheer(ratio: number): string {
  if (ratio >= 0.99) return 'Her şey hazır!';
  if (ratio >= 0.75) return 'Az kaldı, sonuna geldin!';
  if (ratio >= 0.5) return 'Yarıyı geçtin, harikasın!';
  if (ratio >= 0.25) return 'Güzel gidiyor, devam!';
  return 'Hadi başlayalım!';
}

export const GRADES = [
  '1. Sınıf',
  '2. Sınıf',
  '3. Sınıf',
  '4. Sınıf',
  '5. Sınıf',
  '6. Sınıf',
  '7. Sınıf',
  '8. Sınıf',
  '9. Sınıf',
  '10. Sınıf',
  '11. Sınıf',
  '12. Sınıf',
  'Mezun',
];

/** Liseyi bitirip YKS'ye hazırlanan öğrencinin sınıf değeri; sunucuya da bu metin gider. */
export const MEZUN_GRADE = 'Mezun';

/** Lise hedefi, henüz liseye başlamamış 1-8. sınıf öğrencilerine sorulur. */
export const LISE_ONCESI_GRADES = new Set(GRADES.slice(0, 8));

/** Üniversite ve bölüm hedefleri lise öğrencilerine ve mezunlara sorulur. */
export const LISE_GRADES = new Set(GRADES.slice(8));

export const GOALS = [
  'Odak yeteneğimi geliştirmek istiyorum.',
  'Ders çalışma disiplini kazanmak istiyorum.',
  'Ders çalışıyorum ama işe yaramıyor, Koçum Benim ile bu döngüyü kırmak istiyorum.',
  'Matematikte daha iyi olmak istiyorum.',
  'Sınavlarda daha başarılı olmak istiyorum.',
  'Zamanımı daha iyi yönetmek istiyorum.',
  'Ertelemeyi bırakıp düzenli çalışmak istiyorum.',
  'Kendime olan güvenimi artırmak istiyorum.',
  'Hedeflediğim liseye/bölüme girmek istiyorum.',
  'Ailemi gururlandırmak istiyorum.',
];

export const CAREERS = [
  'Doktor',
  'Diş Hekimi',
  'Eczacı',
  'Veteriner Hekim',
  'Mühendis (Bilgisayar)',
  'Mühendis (Yazılım)',
  'Mühendis (Elektrik-Elektronik)',
  'Mühendis (Makine)',
  'Mühendis (İnşaat)',
  'Mühendis (Endüstri)',
  'Mühendis (Kimya)',
  'Mühendis (Havacılık ve Uzay)',
  'Mimar',
  'Avukat',
  'Hâkim / Savcı',
  'Öğretmen',
  'Akademisyen',
  'Yazılım Geliştirici',
  'Yapay Zekâ Mühendisi',
  'Veri Bilimci',
  'Siber Güvenlik Uzmanı',
  'Oyun Geliştirici',
  'Grafik Tasarımcı',
  'Endüstriyel Tasarımcı',
  'Mimari Görselleştirme Uzmanı',
  'Psikolog',
  'Psikiyatrist',
  'Fizyoterapist',
  'Diyetisyen',
  'Hemşire',
  'Ebe',
  'Pilot',
  'Kabin Memuru',
  'Denizci / Kaptan',
  'Gazeteci',
  'Yönetmen',
  'Senarist',
  'Oyuncu',
  'Müzisyen',
  'Ressam / Sanatçı',
  'Moda Tasarımcısı',
  'İç Mimar',
  'Şef / Aşçı',
  'Pastane Şefi',
  'Girişimci',
  'İşletmeci',
  'Ekonomist',
  'Bankacı',
  'Finansal Analist',
  'Muhasebeci / Mali Müşavir',
  'İnsan Kaynakları Uzmanı',
  'Pazarlama Uzmanı',
  'Reklamcı',
  'Sosyolog',
  'Arkeolog',
  'Tarihçi',
  'Diplomat',
  'Siyaset Bilimci',
  'Uluslararası İlişkiler Uzmanı',
  'Polis',
  'Asker',
  'İtfaiyeci',
  'Jandarma',
  'Biyolog',
  'Genetik Mühendisi',
  'Kimyager',
  'Fizikçi',
  'Astronom',
  'Matematikçi',
  'Meteorolog',
  'Jeolog',
  'Ziraat Mühendisi',
  'Gıda Mühendisi',
  'Orman Mühendisi',
  'Çevre Mühendisi',
  'Denetçi / Sigortacı',
  'Antrenör / Spor Bilimci',
  'Fizyoterapist (Spor)',
  'Turizm ve Otelcilik Uzmanı',
  'Sosyal Hizmet Uzmanı',
  'Çocuk Gelişimci',
  'Özel Eğitim Öğretmeni',
];

export const HIGH_SCHOOLS = [
  'Galatasaray Lisesi',
  'İstanbul Erkek Lisesi',
  'Kabataş Erkek Lisesi',
  'Vefa Lisesi',
  'Pertevniyal Lisesi',
  'Kadıköy Anadolu Lisesi',
  'İstanbul Lisesi',
  'Üsküdar Amerikan Lisesi',
  'Robert Kolej',
  'Notre Dame de Sion Fransız Lisesi',
  'Saint-Joseph Fransız Lisesi',
  'Deutsche Schule Istanbul (Alman Lisesi)',
  'İstanbul Erkek Lisesi Fen Bölümü',
  'İstanbul Fen Lisesi',
  'Kabataş Fen Lisesi',
  'Ankara Fen Lisesi',
  'Ankara Atatürk Anadolu Lisesi',
  'TED Ankara Koleji',
  'Bilkent Erzurum Laboratuvar Lisesi',
  'Ankara Gazi Anadolu Lisesi',
  'İzmir Fen Lisesi',
  'Bornova Anadolu Lisesi',
  'İzmir Amerikan Koleji (İzmir Özel Türk Koleji)',
  'Karşıyaka Lisesi',
  'Bursa Erkek Lisesi',
  'Bursa Fen Lisesi',
  'Adana Fen Lisesi',
  'Antalya Fen Lisesi',
  'Eskişehir Fen Lisesi',
  'Kayseri Fen Lisesi',
  'Konya Meram Anadolu Lisesi',
  'Samsun Bahçelievler Anadolu Lisesi',
  'Trabzon Fen Lisesi',
  'Gaziantep Fen Lisesi',
  'Denizli Fen Lisesi',
  'Kocaeli Fen Lisesi',
  'MEF Lisesi',
  'Darüşşafaka Lisesi',
];

export const UNIVERSITIES = [
  'Boğaziçi Üniversitesi',
  'Orta Doğu Teknik Üniversitesi (ODTÜ)',
  'İstanbul Teknik Üniversitesi (İTÜ)',
  'İstanbul Üniversitesi',
  'Ankara Üniversitesi',
  'Hacettepe Üniversitesi',
  'Bilkent Üniversitesi',
  'Koç Üniversitesi',
  'Sabancı Üniversitesi',
  'Galatasaray Üniversitesi',
  'Marmara Üniversitesi',
  'Ege Üniversitesi',
  'Dokuz Eylül Üniversitesi',
  'Gazi Üniversitesi',
  'Yıldız Teknik Üniversitesi',
  'Çukurova Üniversitesi',
  'Akdeniz Üniversitesi',
  'Karadeniz Teknik Üniversitesi',
];

export const DEPARTMENTS = [
  'Bilgisayar Mühendisliği',
  'Yazılım Mühendisliği',
  'Elektrik-Elektronik Mühendisliği',
  'Makine Mühendisliği',
  'Endüstri Mühendisliği',
  'İnşaat Mühendisliği',
  'Kimya Mühendisliği',
  'Tıp',
  'Diş Hekimliği',
  'Eczacılık',
  'Veterinerlik',
  'Hukuk',
  'Psikoloji',
  'Mimarlık',
  'İşletme',
  'İktisat',
  'Uluslararası İlişkiler',
  'Öğretmenlik',
  'Endüstriyel Tasarım',
  'Mimari Restorasyon',
];

/**
 * Günlük çalışma süresi aralıkları. Günlük hedef aralığın alt sınırından okunur
 * ("1-2 saat" → 60 dk). Eski hesaplardaki "2 saat", "30 dakika" gibi değerler de geçerli kalır.
 */
export const DAILY_HOURS = ['1-2 saat', '2-4 saat', '4-6 saat', '6-10 saat', '10-14 saat', '14-16 saat'];

export const DISCIPLINE_MEANINGS = [
  'Her gün küçük adımlar atmak',
  'Planıma sadık kalmak',
  'Canım istemese de başlayabilmek',
  'Dikkat dağıtıcılardan uzak durmak',
  'Başladığım işi tamamlamak',
];

export const COMMITMENT_DURATIONS = ['1 ay', '3 ay', '6 ay', '1 yıl', 'Hedefime ulaşana kadar'];

export const MOTIVATIONS = ['Ailem', 'Geleceğim', 'Başarılarım', 'Arkadaşlarım', 'Hayallerim'];
