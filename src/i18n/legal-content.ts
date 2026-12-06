import type { LegalSection } from '@/components/legal-screen';
import { APP_OWNER, SUPPORT_EMAIL } from '@/lib/legal-constants';

import { LEGAL_CONTENT_MORE } from './legal-content-more';
import type { AppLocale } from './types';

export type LegalDoc = {
  title: string;
  subtitle: string;
  sections: readonly LegalSection[];
};

export type DiagnosticsCopy = {
  menuLabel: string;
  title: string;
  subtitle: string;
  emptyTitle: string;
  emptySub: string;
  clearBtn: string;
  showDetails: string;
  hideDetails: string;
};

export type LegalBundle = {
  lastUpdatedLabel: string;
  updatedDate: string;
  privacy: LegalDoc;
  terms: LegalDoc;
  disclosure: LegalDoc;
  diagnostics: DiagnosticsCopy;
};

const CORE_LEGAL_CONTENT: Record<'tr' | 'en' | 'de' | 'fr' | 'es' | 'it', LegalBundle> = {
  tr: {
    lastUpdatedLabel: 'Son güncelleme',
    updatedDate: '15 Eylül 2026',
    privacy: {
      title: 'Gizlilik Politikası',
      subtitle: 'Verilerini nasıl topladığımızı ve kullandığımızı açıklar',
      sections: [
        {
          heading: '1. Giriş',
          body:
            'Koçum Benim ("Uygulama"), odaklanma, planlama ve çalışma takibi yapmana yardımcı olan kişisel bir koçluk ve üretkenlik uygulamasıdır. Bu Gizlilik Politikası, Uygulamayı kullanırken hangi kişisel verilerin toplandığını, nasıl kullanıldığını ve haklarını nasıl kullanabileceğini açıklar.',
        },
        {
          heading: '2. Topladığımız Veriler',
          body:
            'Hesap bilgileri: e-posta adresi, ad, soyad, takma ad, çalışma modu/sınıf seviyesi ve şifrelenmiş parola (veya Apple / Google ile Giriş Yap kimlik bilgileri). Hedef profili: odak amacı, günlük hedef süresi, koçluk tonu ve opsiyonel veli e-postası. Kullanım verileri: odak oturumları, çalışma planları, görevler, seri ve XP puanları. İçerik: sınav modunda gönderdiğin soru fotoğrafları ve çizim/notlar. Cihaz bilgisi: bildirim göndermek için push token ve temel cihaz modeli.',
        },
        {
          heading: '3. Verilerin Kullanım Amaçları',
          body:
            'Verilerini hesabını oluşturmak ve doğrulamak; odak oturumlarını, planlarını ve raporlarını sunmak; seri ve XP takibini hesaplamak; tercih ettiğin bildirimleri göndermek; onay verdiysen ilerleme özetlerini veli e-postana iletmek ve Uygulamayı güvenli tutmak için kullanırız.',
        },
        {
          heading: '4. Verilerin Paylaşımı',
          body:
            'Verilerin, Uygulamayı çalıştıran sunucu ve altyapı sağlayıcıları dışında hiçbir üçüncü tarafla pazarlama amacıyla paylaşılmaz veya satılmaz. Veli e-postası eklediysen ilerleme özetleri o adrese gönderilebilir. Yasal bir yükümlülük gerektirmedikçe yetkili makamlarla paylaşılmaz.',
        },
        {
          heading: '5. Veri Güvenliği ve Saklama Süresi',
          body:
            'Parolan şifrelenmiş olarak saklanır ve tüm veri iletimi şifreli bağlantı üzerinden yapılır. Verilerini hesabın aktif olduğu sürece saklarız; hesabını Ayarlar üzerinden sildiğinde tüm kişisel verilerin kalıcı olarak silinir.',
        },
        {
          heading: '6. Genç Kullanıcıların Gizliliği',
          body:
            `Reşit olmayan kullanıcılar için isteğe bağlı veli e-postası özelliği sunulur. Ebeveynler çocuklarının hesabıyla ilgili bilgi almak veya silme talebinde bulunmak için ${SUPPORT_EMAIL} adresinden bize ulaşabilir.`,
        },
        {
          heading: '7. Üçüncü Taraf Hizmetler, Reklam ve Abonelik',
          body:
            'Ücretsiz planda Google AdMob aracılığıyla yalnızca kişiselleştirilmemiş (non-personalized) ve yaş grubuna uygun reklamlar gösterilir; uygulamalar arası takip (cross-app tracking) yapılmaz. Koçum Pro abonelikleri Apple App Store veya Google Play üzerinden yürütülür ve abonelik doğrulaması için RevenueCat kullanılır; ödeme bilgilerin sunucularımızda saklanmaz. Ürün deneyimini iyileştirmek için PostHog analitiği kullanılır; doğrudan kimlik bilgileri veya ekran kaydı paylaşılmaz.',
        },
        {
          heading: '8. Hakların ve İletişim',
          body:
            `6698 sayılı KVKK ve geçerli veri koruma yasaları kapsamında verilerine erişme, düzeltme ve silme haklarına sahipsin. Taleplerin için ${SUPPORT_EMAIL} adresinden bize ulaşabilirsin.`,
        },
      ],
    },
    terms: {
      title: 'Kullanım Şartları',
      subtitle: 'Uygulamayı kullanırken kabul ettiğin kurallar',
      sections: [
        {
          heading: '1. Kabul',
          body:
            'Koçum Benim’i ("Uygulama") indirerek, hesap oluşturarak veya kullanarak bu Kullanım Şartlarını kabul etmiş sayılırsın. 18 yaşından küçüksen, bu şartları bir ebeveyn veya yasal vasi gözetiminde kabul ettiğini varsayıyoruz.',
        },
        {
          heading: '2. Hizmet Tanımı',
          body:
            'Uygulama; odak oturumlarını yönetmeni, kişisel çalışma planları oluşturmanı, arkadaşlarınla beraber odaklanmanı, raporlarını takip etmeni ve sınav modunda sorularını göndermeni sağlayan bir üretkenlik ve çalışma takip aracıdır. Tıbbi veya psikolojik danışmanlık hizmeti vermez.',
        },
        {
          heading: '3. Hesap Güvenliği ve Kullanım Kuralları',
          body:
            `Hesap bilgilerinin doğruluğundan ve parolanın gizliliğinden sen sorumlusun. Uygulamayı yalnızca yasalara ve genel ahlaka uygun şekilde kullanmayı kabul edersin. Yetkisiz erişim şüphesinde ${SUPPORT_EMAIL} adresinden bize bildir.`,
        },
        {
          heading: '4. Fikri Mülkiyet',
          body:
            'Uygulama içindeki tasarım, logo, maskot, metin ve yazılımın tüm hakları Koçum Benim’e aittir. Kendi oluşturduğun plan, not ve soru içerikleri sana aittir; Uygulamanın işleyişi için işlenmesine izin vermiş olursun.',
        },
        {
          heading: '5. Koçum Pro Abonelik Koşulları',
          body:
            'Temel odaklanma ve manuel planlama özellikleri ücretsiz sunulur. Sınırsız Koçum sohbeti, otomatik çok günlük planlama, sınırsız arkadaşla beraber odak odaları, sınırsız analiz/raporlar, sınav modunda aylık 60 reklamsız görsel soru ve tamamen reklamsız deneyim sunan "Koçum Pro" aylık veya yıllık otomatik yenilenen abonelikle satın alınabilir. Ödeme satın alma onayında App Store veya Google Play hesabına yansıtılır. Mevcut dönem bitiminden en az 24 saat önce iptal edilmedikçe abonelik otomatik yenilenir. Aboneliğini cihazının mağaza Hesap Ayarlarından dilediğin zaman yönetebilir ve iptal edebilirsin.',
        },
        {
          heading: '6. Sorumluluk, Değişiklik ve İletişim',
          body:
            `Uygulama "olduğu gibi" sunulur; özellikler zaman içinde güncellenebilir. Bu şartlar Türkiye Cumhuriyeti yasalarına tabidir. Soruların için ${SUPPORT_EMAIL} adresinden bize ulaşabilirsin.`,
        },
      ],
    },
    disclosure: {
      title: 'Aydınlatma Metni',
      subtitle: 'KVKK kapsamında kişisel veri işleme bilgilendirmesi',
      sections: [
        {
          heading: '1. Veri Sorumlusunun Kimliği',
          body:
            `6698 sayılı Kişisel Verilerin Korunması Kanunu ("KVKK") uyarınca kişisel verilerin ${APP_OWNER} ("Veri Sorumlusu") tarafından işlenmektedir. İletişim: ${SUPPORT_EMAIL}.`,
        },
        {
          heading: '2. İşleme Amaçları ve İşlenen Veriler',
          body:
            'Kimlik/iletişim verileri (ad, soyad, takma ad, e-posta, opsiyonel veli e-postası), profil/hedef verileri, odak ve plan kullanım verileri, sınav modunda gönderilen soru görselleri ve işlem güvenliği verileri (şifrelenmiş parola, push token); hesabının yönetilmesi, odak/plan hizmetlerinin sunulması, istatistiklerin hesaplanması ve yasal yükümlülüklerin yerine getirilmesi amaçlarıyla işlenir.',
        },
        {
          heading: '3. Verilerin Aktarımı ve Hukuki Sebep',
          body:
            'Verilerin yalnızca Uygulamayı barındıran altyapı sağlayıcıları ve yasal zorunluluk hâlinde yetkili kurumlarla paylaşılır; ticari amaçla üçüncü kişilere satılmaz. Veriler KVKK Madde 5 kapsamındaki sözleşmenin kurulması/ifası ve meşru menfaat hukuki sebeplerine dayanılarak elektronik ortamda toplanır.',
        },
        {
          heading: '4. KVKK Madde 11 Kapsamındaki Hakların ve Başvuru',
          body:
            `Verilerinin işlenip işlenmediğini öğrenme, bilgi talep etme, düzeltme, silme ve itiraz etme haklarına sahipsin. Taleplerini kayıtlı e-posta adresinden ${SUPPORT_EMAIL} adresine iletebilirsin; başvurular en geç 30 gün içinde ücretsiz sonuçlandırılır.`,
        },
      ],
    },
    diagnostics: {
      menuLabel: 'Hata Kayıtları',
      title: 'Hata Kayıtları',
      subtitle: 'Son 25 hata — destekle paylaşmak için',
      emptyTitle: 'Kayıtlı hata yok',
      emptySub: 'Uygulama bir hatayla karşılaşırsa kodu ve detayı burada birikir.',
      clearBtn: 'Kayıtları Temizle',
      showDetails: 'Teknik detayı göster',
      hideDetails: 'Detayı gizle',
    },
  },
  en: {
    lastUpdatedLabel: 'Last updated',
    updatedDate: 'September 15, 2026',
    privacy: {
      title: 'Privacy Policy',
      subtitle: 'How we collect, use, and protect your data',
      sections: [
        {
          heading: '1. Introduction',
          body:
            'Kocum ("the App") is a personal focus, planning, and study companion designed to help you build consistent habits. This Privacy Policy explains what personal data we collect, how we use it, and how you can exercise your rights.',
        },
        {
          heading: '2. Data We Collect',
          body:
            'Account info: email address, name, nickname, focus mode/grade level, and encrypted password (or Sign in with Apple / Google authentication details). Goal profile: focus purpose, daily target duration, preferred coaching tone, and optional parent email. Usage data: focus sessions, study plans, streaks, and XP. Device info: push notification token and basic device model.',
        },
        {
          heading: '3. How We Use Your Data',
          body:
            'We use your data to create and authenticate your account, run your focus sessions and schedules, calculate progress reports and streaks, send reminders you enable, and keep the App reliable and secure.',
        },
        {
          heading: '4. Data Sharing',
          body:
            'We never sell your personal data or share it with third parties for marketing. Data is only processed by essential infrastructure providers that run the App, or when legally required.',
        },
        {
          heading: '5. Security & Data Retention',
          body:
            'Passwords are stored encrypted and all network traffic uses encrypted connections. We keep your data while your account is active. When you delete your account in Settings, your personal data is permanently deleted.',
        },
        {
          heading: '6. Young Users & Parental Support',
          body:
            `Parents or guardians who wish to inquire about or request deletion of a minor’s account may contact us anytime at ${SUPPORT_EMAIL}.`,
        },
        {
          heading: '7. Third-Party Services, Ads & Subscriptions',
          body:
            'On the free plan, Google AdMob displays only non-personalized, age-appropriate ads; no cross-app tracking is performed. Kocum Pro subscriptions are billed through the Apple App Store or Google Play and verified via RevenueCat — we never store your payment card details. PostHog product analytics helps us improve app usability without collecting screen recordings or cross-app tracking data.',
        },
        {
          heading: '8. Your Rights & Contact',
          body:
            `Under applicable privacy laws (including GDPR and KVKK), you have the right to access, correct, or delete your personal data. Contact us anytime at ${SUPPORT_EMAIL}.`,
        },
      ],
    },
    terms: {
      title: 'Terms of Use',
      subtitle: 'Rules you agree to when using the app',
      sections: [
        {
          heading: '1. Acceptance',
          body:
            'By downloading, creating an account, or using Kocum ("the App"), you agree to these Terms of Use. If you are under 18, you confirm that you have permission from a parent or legal guardian.',
        },
        {
          heading: '2. Service Description',
          body:
            'Kocum helps you run focus sessions, schedule study plans, focus together with friends, and track your progress through streaks, XP, and reports. The App does not provide medical, psychological, or professional counseling services.',
        },
        {
          heading: '3. Account Security & Conduct',
          body:
            `You are responsible for keeping your password confidential and for activity under your account. You agree to use the App lawfully and respectfully. Report suspected unauthorized access immediately to ${SUPPORT_EMAIL}.`,
        },
        {
          heading: '4. Intellectual Property',
          body:
            'All designs, logos, mascots, copy, and software belong to Kocum. You retain ownership of the plans and notes you create, granting us permission to process them solely to deliver the service.',
        },
        {
          heading: '5. Kocum Pro Subscription Terms',
          body:
            'Core focus timer and manual planning features are free. Kocum Pro (offering unlimited Kocum chats, automatic multi-day planning, unlimited Focus Together rooms, unlimited reports & insights, and a 100% ad-free experience) is available as a monthly or annual auto-renewing subscription. Payment is charged to your Apple App Store or Google Play account upon confirmation. Subscriptions renew automatically unless canceled at least 24 hours before the end of the current period. You can manage or cancel your subscription anytime in your device’s App Store or Google Play Account Settings.',
        },
        {
          heading: '6. Liability, Updates & Contact',
          body:
            `The App is provided "as is" and features may evolve over time. To the maximum extent permitted by law, we are not liable for indirect damages. Questions? Reach us at ${SUPPORT_EMAIL}.`,
        },
      ],
    },
    disclosure: {
      title: 'Data Disclosure Notice',
      subtitle: 'Information on how your personal data is processed',
      sections: [
        {
          heading: '1. Data Controller',
          body:
            `Your personal data is processed by ${APP_OWNER} ("Data Controller") in accordance with applicable data protection regulations (KVKK / GDPR). Contact: ${SUPPORT_EMAIL}.`,
        },
        {
          heading: '2. Purposes & Categories of Data',
          body:
            'We process account/contact data (name, nickname, email, optional parent email), goal preferences, focus and schedule history, and security metadata (encrypted password, push token) to manage your account, deliver focus & planning tools, compute analytics, and meet legal obligations.',
        },
        {
          heading: '3. Transfers & Legal Basis',
          body:
            'Data is shared only with core hosting/infrastructure providers required to operate the App and never sold commercially. Processing is based on contract performance and legitimate interest to run a secure service.',
        },
        {
          heading: '4. Your Rights & Requests',
          body:
            `You may request access, correction, deletion, or information about your data by emailing ${SUPPORT_EMAIL} from your registered address. Requests are completed free of charge within 30 days.`,
        },
      ],
    },
    diagnostics: {
      menuLabel: 'Diagnostics',
      title: 'Error Logs',
      subtitle: 'Last 25 errors — share with support if needed',
      emptyTitle: 'No recorded errors',
      emptySub: 'If the app encounters an error, its code and details will appear here.',
      clearBtn: 'Clear Logs',
      showDetails: 'Show technical details',
      hideDetails: 'Hide details',
    },
  },
  de: {
    lastUpdatedLabel: 'Zuletzt aktualisiert',
    updatedDate: '15. September 2026',
    privacy: {
      title: 'Datenschutzerklärung',
      subtitle: 'Wie wir deine Daten erfassen, nutzen und schützen',
      sections: [
        {
          heading: '1. Einleitung',
          body:
            'Kocum („die App“) ist dein persönlicher Begleiter für Fokus, Planung und Lernroutinen. Diese Datenschutzerklärung erläutert, welche personenbezogenen Daten wir erfassen, wie wir sie verwenden und welche Rechte du hast.',
        },
        {
          heading: '2. Welche Daten wir erfassen',
          body:
            'Kontodaten: E-Mail-Adresse, Name, Spitzname, Modus/Stufe und verschlüsseltes Passwort (oder Apple-/Google-Anmeldedaten). Zielprofil: Fokusziel, tägliches Zeitlimit, Tonfall und optionale Eltern-E-Mail. Nutzungsdaten: Fokussitzungen, Pläne, Serien und XP. Gerätedaten: Push-Token und einfaches Gerätemodell.',
        },
        {
          heading: '3. Verwendungszwecke',
          body:
            'Wir nutzen deine Daten zur Kontoerstellung, Durchführung von Fokussitzungen und Plänen, Berechnung von Berichten und Serien, Versand gewünschter Erinnerungen sowie zur Sicherheit der App.',
        },
        {
          heading: '4. Datenweitergabe',
          body:
            'Wir verkaufen deine Daten niemals und geben sie nicht zu Werbezwecken an Dritte weiter. Eine Verarbeitung erfolgt nur durch notwendige Infrastruktur-Dienstleister oder bei gesetzlicher Pflicht.',
        },
        {
          heading: '5. Sicherheit & Speicherdauer',
          body:
            'Passwörter werden verschlüsselt gespeichert und alle Übertragungen sind verschlüsselt. Deine Daten bleiben gespeichert, solange dein Konto aktiv ist, und werden bei Kontolöschung dauerhaft entfernt.',
        },
        {
          heading: '6. Drittanbieter, Werbung & Abonnements',
          body:
            'Im kostenlosen Tarif zeigt Google AdMob ausschließlich nicht-personalisierte, altersgerechte Werbung ohne App-übergreifendes Tracking. Kocum Pro-Abos laufen über den Apple App Store oder Google Play (Verifizierung über RevenueCat); Zahlungsdaten speichern wir nicht. PostHog hilft bei der Produktverbesserung ohne Bildschirmaufnahmen.',
        },
        {
          heading: '7. Deine Rechte & Kontakt',
          body:
            `Gemäß DSGVO und geltendem Datenschutzrecht hast du Anspruch auf Auskunft, Berichtigung und Löschung deiner Daten. Kontaktiere uns jederzeit unter ${SUPPORT_EMAIL}.`,
        },
      ],
    },
    terms: {
      title: 'Nutzungsbedingungen',
      subtitle: 'Regeln für die Nutzung der App',
      sections: [
        {
          heading: '1. Zustimmung',
          body:
            'Durch das Herunterladen, Registrieren oder Nutzen von Kocum („die App“) stimmst du diesen Nutzungsbedingungen zu. Unter 18 Jahren setzt die Nutzung das Einverständnis der Erziehungsberechtigten voraus.',
        },
        {
          heading: '2. Leistungsbeschreibung',
          body:
            'Kocum unterstützt dich bei Fokussitzungen, Lernplänen, gemeinsamem Fokussieren mit Freunden und Fortschrittsberichten. Die App ersetzt keine medizinische oder psychologische Beratung.',
        },
        {
          heading: '3. Kontosicherheit & Nutzung',
          body:
            `Du bist für die Vertraulichkeit deines Passworts verantwortlich und nutzt die App gesetzeskonform. Melde unbefugten Zugriff sofort an ${SUPPORT_EMAIL}.`,
        },
        {
          heading: '4. Geistiges Eigentum',
          body:
            'Alle Designs, Logos, Maskottchen, Texte und Software gehören Kocum. Deine erstellten Pläne und Notizen bleiben dein Eigentum.',
        },
        {
          heading: '5. Kocum Pro-Abonnementbedingungen',
          body:
            'Grundfunktionen wie Fokus-Timer und manuelle Planung sind kostenlos. Kocum Pro (unbegrenzter Kocum-Chat, automatische Mehrtagespläne, unbegrenzte Gemeinsam-Fokussieren-Räume, unbegrenzte Berichte und 100 % werbefreie Nutzung) ist als monatliches oder jährliches Abo verfügbar. Die Abrechnung erfolgt über App Store oder Google Play und verlängert sich automatisch, sofern nicht mindestens 24 Stunden vor Ablauf gekündigt wird. Verwaltung jederzeit in den Store-Kontoeinstellungen.',
        },
        {
          heading: '6. Haftung, Änderungen & Kontakt',
          body:
            `Die App wird „wie besehen“ bereitgestellt und laufend weiterentwickelt. Bei Fragen wende dich an ${SUPPORT_EMAIL}.`,
        },
      ],
    },
    disclosure: {
      title: 'Informationspflicht zum Datenschutz',
      subtitle: 'Hinweise zur Verarbeitung personenbezogener Daten',
      sections: [
        {
          heading: '1. Verantwortlicher',
          body:
            `Verantwortlich für die Datenverarbeitung ist ${APP_OWNER}. Kontakt: ${SUPPORT_EMAIL}.`,
        },
        {
          heading: '2. Zwecke & Datenkategorien',
          body:
            'Verarbeitet werden Konto- und Kontaktdaten, Zielpräferenzen, Fokus- und Planverläufe sowie Sicherheitsdaten (verschlüsseltes Passwort, Push-Token) zur Bereitstellung der App, Statistikberechnung und Erfüllung gesetzlicher Pflichten.',
        },
        {
          heading: '3. Rechtsgrundlage & Weitergabe',
          body:
            'Die Verarbeitung beruht auf Vertragserfüllung und berechtigtem Interesse an einem sicheren Betrieb. Eine Weitergabe erfolgt nur an technische Hosting-Partner oder bei gesetzlicher Pflicht.',
        },
        {
          heading: '4. Betroffenenrechte & Antrag',
          body:
            `Du kannst Auskunft, Berichtigung oder Löschung jederzeit per E-Mail von deiner registrierten Adresse an ${SUPPORT_EMAIL} beantragen. Bearbeitung kostenlos innerhalb von 30 Tagen.`,
        },
      ],
    },
    diagnostics: {
      menuLabel: 'Diagnose',
      title: 'Fehlerprotokolle',
      subtitle: 'Letzte 25 Fehler — zum Teilen mit dem Support',
      emptyTitle: 'Keine Fehler gespeichert',
      emptySub: 'Wenn ein Fehler auftritt, erscheinen Code und Details hier.',
      clearBtn: 'Protokolle löschen',
      showDetails: 'Technische Details anzeigen',
      hideDetails: 'Details ausblenden',
    },
  },
  fr: {
    lastUpdatedLabel: 'Dernière mise à jour',
    updatedDate: '15 septembre 2026',
    privacy: {
      title: 'Politique de confidentialité',
      subtitle: 'Comment nous collectons, utilisons et protégeons tes données',
      sections: [
        {
          heading: '1. Introduction',
          body:
            'Kocum (« l’Application ») est un compagnon de concentration et de planification conçu pour t’aider à garder un rythme régulier. Cette politique explique quelles données sont collectées, comment elles sont utilisées et quels sont tes droits.',
        },
        {
          heading: '2. Données collectées',
          body:
            'Données de compte : e-mail, nom, pseudo, mode/niveau et mot de passe chiffré (ou identifiants Apple / Google). Profil d’objectifs : but de concentration, objectif quotidien, ton de coaching et e-mail parental facultatif. Données d’usage : sessions de focus, plans, séries et XP. Appareil : jeton de notification push et modèle de base.',
        },
        {
          heading: '3. Utilisation des données',
          body:
            'Nous utilisons tes données pour créer et sécuriser ton compte, gérer tes sessions et plans, calculer tes rapports et séries, envoyer tes rappels et améliorer la fiabilité de l’Application.',
        },
        {
          heading: '4. Partage des données',
          body:
            'Nous ne vendons jamais tes données et ne les partageons pas à des fins publicitaires. Seuls les prestataires techniques indispensables au fonctionnement y ont accès, ou les autorités si la loi l’exige.',
        },
        {
          heading: '5. Sécurité et conservation',
          body:
            'Les mots de passe sont chiffrés et toutes les communications sont sécurisées. Tes données sont conservées tant que ton compte est actif, puis supprimées définitivement lorsque tu supprimes ton compte dans les Paramètres.',
        },
        {
          heading: '6. Services tiers, publicités et abonnements',
          body:
            'Sur la formule gratuite, Google AdMob affiche uniquement des annonces non personnalisées et adaptées à l’âge, sans suivi inter-applications. Les abonnements Kocum Pro sont gérés par l’App Store ou Google Play (vérifiés via RevenueCat) ; nous ne stockons aucune carte bancaire. PostHog sert uniquement à l’analyse produit sans enregistrement d’écran.',
        },
        {
          heading: '7. Tes droits et contact',
          body:
            `Conformément au RGPD et aux lois applicables, tu disposes d’un droit d’accès, de rectification et de suppression. Écris-nous à ${SUPPORT_EMAIL}.`,
        },
      ],
    },
    terms: {
      title: 'Conditions d’utilisation',
      subtitle: 'Règles acceptées lors de l’utilisation de l’application',
      sections: [
        {
          heading: '1. Acceptation',
          body:
            'En téléchargeant ou en utilisant Kocum (« l’Application »), tu acceptes ces conditions. Si tu as moins de 18 ans, tu confirmes disposer de l’accord d’un parent ou tuteur légal.',
        },
        {
          heading: '2. Description du service',
          body:
            'Kocum t’aide à lancer des sessions de focus, planifier tes journées, travailler avec des amis et suivre tes progrès. L’Application ne fournit aucun conseil médical ou psychologique.',
        },
        {
          heading: '3. Sécurité du compte et règles',
          body:
            `Tu es responsable de la confidentialité de ton mot de passe et de l’usage de ton compte. Signale tout accès non autorisé à ${SUPPORT_EMAIL}.`,
        },
        {
          heading: '4. Propriété intellectuelle',
          body:
            'Les designs, logos, mascottes, textes et logiciels appartiennent à Kocum. Tes plans et notes restent ta propriété.',
        },
        {
          heading: '5. Conditions d’abonnement Kocum Pro',
          body:
            'Le minuteur de focus et la planification manuelle sont gratuits. Kocum Pro (chat illimité avec Kocum, planification automatique multi-jours, salles Focus Ensemble illimitées, rapports illimités et expérience 100 % sans publicité) est proposé en abonnement mensuel ou annuel à renouvellement automatique via l’App Store ou Google Play. Le renouvellement est automatique sauf annulation au moins 24 h avant la fin de la période en cours, gérable à tout moment dans les réglages de ton compte App Store / Google Play.',
        },
        {
          heading: '6. Responsabilité, modifications et contact',
          body:
            `L’Application est fournie « en l’état » et peut évoluer. Pour toute question, contacte ${SUPPORT_EMAIL}.`,
        },
      ],
    },
    disclosure: {
      title: 'Notice de traitement des données',
      subtitle: 'Informations sur le traitement de tes données personnelles',
      sections: [
        {
          heading: '1. Responsable du traitement',
          body:
            `Tes données personnelles sont traitées par ${APP_OWNER} (« Responsable du traitement »). Contact : ${SUPPORT_EMAIL}.`,
        },
        {
          heading: '2. Finalités et catégories de données',
          body:
            'Nous traitons tes données de compte, préférences d’objectifs, historique de focus/plans et données de sécurité (mot de passe chiffré, jeton push) pour fournir le service, calculer tes statistiques et respecter nos obligations légales.',
        },
        {
          heading: '3. Base légale et destinataires',
          body:
            'Le traitement repose sur l’exécution du contrat et l’intérêt légitime d’assurer un service sécurisé. Les données ne sont partagées qu’avec nos prestataires d’hébergement ou en cas d’obligation légale.',
        },
        {
          heading: '4. Tes droits et demandes',
          body:
            `Tu peux demander l’accès, la correction ou la suppression de tes données en écrivant à ${SUPPORT_EMAIL} depuis ton adresse enregistrée. Traitement gratuit sous 30 jours.`,
        },
      ],
    },
    diagnostics: {
      menuLabel: 'Diagnostics',
      title: 'Journaux d’erreurs',
      subtitle: '25 dernières erreurs — à partager avec le support',
      emptyTitle: 'Aucune erreur enregistrée',
      emptySub: 'Si une erreur survient, son code et ses détails apparaîtront ici.',
      clearBtn: 'Effacer les journaux',
      showDetails: 'Afficher les détails techniques',
      hideDetails: 'Masquer les détails',
    },
  },
  es: {
    lastUpdatedLabel: 'Última actualización',
    updatedDate: '15 de septiembre de 2026',
    privacy: {
      title: 'Política de privacidad',
      subtitle: 'Cómo recopilamos, usamos y protegemos tus datos',
      sections: [
        {
          heading: '1. Introducción',
          body:
            'Kocum («la App») es tu compañero personal de enfoque y planificación para construir hábitos constantes. Esta política explica qué datos recopilamos, cómo los usamos y cuáles son tus derechos.',
        },
        {
          heading: '2. Datos que recopilamos',
          body:
            'Datos de cuenta: correo electrónico, nombre, apodo, modo/nivel y contraseña cifrada (o inicio con Apple / Google). Perfil de metas: propósito de enfoque, meta diaria, tono y correo parental opcional. Datos de uso: sesiones de enfoque, planes, rachas y XP. Dispositivo: token de notificaciones y modelo básico.',
        },
        {
          heading: '3. Uso de los datos',
          body:
            'Usamos tus datos para crear y proteger tu cuenta, ejecutar sesiones y planes, calcular reportes y rachas, enviar los recordatorios que actives y mantener la App segura.',
        },
        {
          heading: '4. Compartición de datos',
          body:
            'Nunca vendemos tus datos ni los compartimos con fines de marketing. Solo los procesan proveedores de infraestructura esenciales o autoridades cuando la ley lo exige.',
        },
        {
          heading: '5. Seguridad y conservación',
          body:
            'Las contraseñas se almacenan cifradas y todo el tráfico viaja cifrado. Conservamos tus datos mientras tu cuenta esté activa y los eliminamos permanentemente al borrar tu cuenta en Ajustes.',
        },
        {
          heading: '6. Servicios de terceros, anuncios y suscripciones',
          body:
            'En el plan gratuito, Google AdMob muestra solo anuncios no personalizados y aptos para la edad, sin rastreo entre apps. Las suscripciones Kocum Pro se gestionan mediante App Store o Google Play (verificadas con RevenueCat); no almacenamos tarjetas. PostHog nos ayuda a mejorar la app sin grabaciones de pantalla.',
        },
        {
          heading: '7. Tus derechos y contacto',
          body:
            `Tienes derecho a acceder, corregir y eliminar tus datos personales. Escríbenos en cualquier momento a ${SUPPORT_EMAIL}.`,
        },
      ],
    },
    terms: {
      title: 'Términos de uso',
      subtitle: 'Reglas que aceptas al usar la aplicación',
      sections: [
        {
          heading: '1. Aceptación',
          body:
            'Al descargar, crear cuenta o usar Kocum («la App»), aceptas estos Términos de uso. Si eres menor de 18 años, confirmas contar con el permiso de tu padre, madre o tutor legal.',
        },
        {
          heading: '2. Descripción del servicio',
          body:
            'Kocum te permite realizar sesiones de enfoque, organizar planes de estudio, enfocarte con amigos y seguir tu progreso. La App no ofrece asesoramiento médico ni psicológico.',
        },
        {
          heading: '3. Seguridad y uso responsable',
          body:
            `Eres responsable de mantener tu contraseña segura y de la actividad en tu cuenta. Reporta cualquier acceso no autorizado a ${SUPPORT_EMAIL}.`,
        },
        {
          heading: '4. Propiedad intelectual',
          body:
            'Todos los diseños, logotipos, mascotas, textos y software pertenecen a Kocum. Los planes y notas que crees siguen siendo tuyos.',
        },
        {
          heading: '5. Condiciones de suscripción Kocum Pro',
          body:
            'El temporizador y la planificación manual son gratuitos. Kocum Pro (chat ilimitado con Kocum, planificación automática de varios días, salas Enfoque Juntos ilimitadas, informes ilimitados y experiencia 100 % sin anuncios) está disponible como suscripción mensual o anual con renovación automática en App Store o Google Play. Se renueva automáticamente salvo cancelación al menos 24 horas antes del fin del periodo actual; puedes gestionarla en los ajustes de tu tienda.',
        },
        {
          heading: '6. Responsabilidad, cambios y contacto',
          body:
            `La App se ofrece «tal cual» y puede actualizarse con el tiempo. Si tienes preguntas, escríbenos a ${SUPPORT_EMAIL}.`,
        },
      ],
    },
    disclosure: {
      title: 'Aviso de tratamiento de datos',
      subtitle: 'Información sobre el tratamiento de tus datos personales',
      sections: [
        {
          heading: '1. Responsable del tratamiento',
          body:
            `Tus datos personales son tratados por ${APP_OWNER} («Responsable»). Contacto: ${SUPPORT_EMAIL}.`,
        },
        {
          heading: '2. Finalidades y datos tratados',
          body:
            'Tratamos datos de cuenta y contacto, objetivos, historial de enfoque/planes y metadatos de seguridad (contraseña cifrada, token push) para operar tu cuenta, generar estadísticas y cumplir obligaciones legales.',
        },
        {
          heading: '3. Base legal y transferencias',
          body:
            'El tratamiento se basa en la ejecución del servicio y el interés legítimo en mantenerlo seguro. Solo se comparte con proveedores técnicos de alojamiento o por mandato legal.',
        },
        {
          heading: '4. Derechos y solicitudes',
          body:
            `Puedes solicitar acceso, rectificación o eliminación enviando un correo desde tu dirección registrada a ${SUPPORT_EMAIL}. Respuesta gratuita en un máximo de 30 días.`,
        },
      ],
    },
    diagnostics: {
      menuLabel: 'Diagnóstico',
      title: 'Registro de errores',
      subtitle: 'Últimos 25 errores — para compartir con soporte',
      emptyTitle: 'Sin errores registrados',
      emptySub: 'Si la app encuentra un error, su código y detalles aparecerán aquí.',
      clearBtn: 'Limpiar registros',
      showDetails: 'Mostrar detalles técnicos',
      hideDetails: 'Ocultar detalles',
    },
  },
  it: {
    lastUpdatedLabel: 'Ultimo aggiornamento',
    updatedDate: '15 settembre 2026',
    privacy: {
      title: 'Informativa sulla privacy',
      subtitle: 'Come raccogliamo, utilizziamo e proteggiamo i tuoi dati',
      sections: [
        {
          heading: '1. Introduzione',
          body:
            'Kocum («l’App») è il tuo compagno personale per focus, pianificazione e studio costante. Questa informativa spiega quali dati raccogliamo, come li utilizziamo e quali sono i tuoi diritti.',
        },
        {
          heading: '2. Dati raccolti',
          body:
            'Dati account: email, nome, nickname, modalità/livello e password cifrata (o accesso con Apple / Google). Profilo obiettivi: scopo di focus, obiettivo giornaliero, tono e email genitore facoltativa. Dati di utilizzo: sessioni, piani, serie e XP. Dispositivo: token push e modello base.',
        },
        {
          heading: '3. Finalità d’uso',
          body:
            'Usiamo i dati per gestire l’account, eseguire sessioni e piani, calcolare report e serie, inviare i promemoria attivati e mantenere sicura l’App.',
        },
        {
          heading: '4. Condivisione dei dati',
          body:
            'Non vendiamo mai i tuoi dati né li condividiamo per scopi pubblicitari. L’accesso è limitato ai fornitori tecnici indispensabili o ad obblighi di legge.',
        },
        {
          heading: '5. Sicurezza e conservazione',
          body:
            'Le password sono cifrate e le trasmissioni protette. Conserviamo i dati finché l’account è attivo; eliminando l’account dalle Impostazioni i dati vengono cancellati definitivamente.',
        },
        {
          heading: '6. Servizi terzi, annunci e abbonamenti',
          body:
            'Nel piano gratuito Google AdMob mostra solo annunci non personalizzati e adatti all’età, senza tracciamento tra app. Gli abbonamenti Kocum Pro sono gestiti da App Store o Google Play (verificati tramite RevenueCat); non memorizziamo dati di pagamento. PostHog aiuta a migliorare l’app senza registrazioni schermo.',
        },
        {
          heading: '7. I tuoi diritti e contatti',
          body:
            `Ai sensi del GDPR e delle leggi applicabili puoi accedere, correggere o eliminare i tuoi dati scrivendo a ${SUPPORT_EMAIL}.`,
        },
      ],
    },
    terms: {
      title: 'Termini di utilizzo',
      subtitle: 'Regole accettate durante l’uso dell’app',
      sections: [
        {
          heading: '1. Accettazione',
          body:
            'Scaricando o usando Kocum («l’App») accetti questi Termini di utilizzo. Se hai meno di 18 anni confermi il consenso di un genitore o tutore legale.',
        },
        {
          heading: '2. Descrizione del servizio',
          body:
            'Kocum ti aiuta a gestire sessioni di focus, piani giornalieri, studio con amici e progressi. L’App non fornisce consulenza medica o psicologica.',
        },
        {
          heading: '3. Sicurezza dell’account e condotta',
          body:
            `Sei responsabile della riservatezza della password e delle attività sul tuo account. Segnala eventuali accessi non autorizzati a ${SUPPORT_EMAIL}.`,
        },
        {
          heading: '4. Proprietà intellettuale',
          body:
            'Design, loghi, mascotte, testi e software appartengono a Kocum. I piani e le note che crei restano di tua proprietà.',
        },
        {
          heading: '5. Condizioni di abbonamento Kocum Pro',
          body:
            'Timer e pianificazione manuale sono gratuiti. Kocum Pro (chat illimitata con Kocum, pianificazione automatica su più giorni, stanze Focus Insieme illimitate, report illimitati ed esperienza 100% senza pubblicità) è disponibile con abbonamento mensile o annuale a rinnovo automatico su App Store o Google Play. Si rinnova automaticamente salvo disdetta almeno 24 ore prima della scadenza, gestibile in qualsiasi momento dalle impostazioni dello store.',
        },
        {
          heading: '6. Responsabilità, aggiornamenti e contatti',
          body:
            `L’App è fornita «così com’è» e può evolvere nel tempo. Per domande scrivici a ${SUPPORT_EMAIL}.`,
        },
      ],
    },
    disclosure: {
      title: 'Informativa sul trattamento dati',
      subtitle: 'Dettagli sul trattamento dei tuoi dati personali',
      sections: [
        {
          heading: '1. Titolare del trattamento',
          body:
            `I tuoi dati personali sono trattati da ${APP_OWNER} («Titolare»). Contatto: ${SUPPORT_EMAIL}.`,
        },
        {
          heading: '2. Finalità e categorie di dati',
          body:
            'Trattiamo dati di account, obiettivi, cronologia focus/piani e dati di sicurezza (password cifrata, token push) per erogare il servizio, elaborare statistiche e adempiere agli obblighi di legge.',
        },
        {
          heading: '3. Base giuridica e destinatari',
          body:
            'Il trattamento si basa sull’esecuzione del contratto e sul legittimo interesse alla sicurezza del servizio. Condivisione limitata ai fornitori tecnici o ad obblighi normativi.',
        },
        {
          heading: '4. Diritti e richieste',
          body:
            `Puoi richiedere accesso, rettifica o cancellazione scrivendo dal tuo indirizzo registrato a ${SUPPORT_EMAIL}. Risposta gratuita entro 30 giorni.`,
        },
      ],
    },
    diagnostics: {
      menuLabel: 'Diagnostica',
      title: 'Log degli errori',
      subtitle: 'Ultimi 25 errori — da condividere con il supporto',
      emptyTitle: 'Nessun errore registrato',
      emptySub: 'Se l’app incontra un errore, codice e dettagli appariranno qui.',
      clearBtn: 'Cancella log',
      showDetails: 'Mostra dettagli tecnici',
      hideDetails: 'Nascondi dettagli',
    },
  },
};

export const LEGAL_CONTENT: Record<AppLocale, LegalBundle> = {
  ...CORE_LEGAL_CONTENT,
  ...LEGAL_CONTENT_MORE,
};
