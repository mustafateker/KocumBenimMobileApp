import type { AppLocale } from './types';

export type HelpFaqCategory = 'level' | 'focus' | 'questions' | 'curriculum' | 'account';

export type HelpFaqItem = {
  id: string;
  category: HelpFaqCategory;
  /** Yalnızca sınav modundaki öğrencilere gösterilen maddeler. */
  examOnly?: boolean;
  question: string;
  answer: string;
};

export const HELP_FAQS: Record<AppLocale, readonly HelpFaqItem[]> = {
  tr: [
    {
      id: 'xp-sources',
      category: 'level',
      question: 'XP nasıl kazanılır ve hangi aktiviteler puan kazandırır?',
      answer:
        'Odak oturumları (25 dk odak = 15 XP, günde en fazla 6 oturum), günlük check-in (10 XP), 7 günlük kesintisiz seri bonusu (40 XP), plan tamamlama ve sınav modunda soru/deneme çalışmaları ile XP kazanabilirsin.',
    },
    {
      id: 'hard-cap',
      category: 'level',
      question: 'Günlük XP limiti (Hard Cap) nedir?',
      answer:
        'Sağlıklı ve sürdürülebilir bir çalışma temposu oluşturmak için günlük XP tavanı 150 XP olarak belirlenmiştir. Bu sınıra ulaştıktan sonra da odaklanmaya devam edebilirsin; sürelerin istatistiklerine eklenir.',
    },
    {
      id: 'level-characters',
      category: 'level',
      question: 'Seviye sistemi ve karakterler nasıl çalışır?',
      answer:
        'Toplam 10 seviye ve her seviyeye özel bir Koçum karakteri bulunur. Çalıştıkça XP kazanır, Seviye 1’den Seviye 10’a yükselir ve Yıldız Kademelerini açarsın.',
    },
    {
      id: 'focus-mode',
      category: 'focus',
      question: 'Odak modu ve çok oturumlu planlar nasıl çalışır?',
      answer:
        'Ana ekrandan odak süreni, oturum sayını ve aradaki mola süresini seçip hemen başlayabilirsin. Tam ekran odak modunda dikkat dağıtıcılar kapanır, tamamlanan her oturum XP ve serine eklenir.',
    },
    {
      id: 'duo-mode',
      category: 'focus',
      question: 'Arkadaşla Beraber Odak nasıl çalışır?',
      answer:
        'Bir davet kodu oluşturup arkadaşına gönderebilirsin; katıldığında aynı planı eşzamanlı çalışırsınız. Kayıt sonrası 1 ücretsiz oda başlatma hakkın vardır; sonrasında Koçum Pro ile sınırsız oda açabilirsin. Pro bir arkadaşının odasına ise ücretsiz olarak her zaman kodla katılabilirsin.',
    },
    {
      id: 'focus-streak',
      category: 'focus',
      question: 'Seri (streak) nasıl korunur?',
      answer:
        'Her gün en az bir odak oturumu tamamladığında serin 1 gün artar. 7 gün ve üzeri serilerde +%10, 30 gün ve üzeri serilerde +%20 XP bonus çarpanı aktif olur.',
    },
    {
      id: 'ask-question',
      category: 'questions',
      examOnly: true,
      question: 'Koçuma nasıl soru gönderebilirim?',
      answer:
        'Sorular sekmesinden fotoğraf çekip ya da galeriden seçip önemli yerleri işaretleyerek gönderebilirsin. Ücretsiz planda günde 1 soru ödüllü reklam ile gönderilebilir; Koçum Pro ile ayda 60 reklamsız soru hakkın olur.',
    },
    {
      id: 'coach-hint',
      category: 'questions',
      examOnly: true,
      question: '"Koç’un İpucu" özelliği nasıl çalışır?',
      answer:
        'Gönderdiğin sorunun detayında "İpucunu Gör" butonuna bastığında Koçum soruyu inceleyerek doğrudan cevabı vermek yerine doğru formülü veya ilk çözüm adımını hatırlatan pedagojik bir ipucu sunar.',
    },
    {
      id: 'curriculum-plan',
      category: 'curriculum',
      question: 'Manuel planlama ve otomatik toplu planlama arasındaki fark nedir?',
      answer:
        'Planım sekmesinden dilediğin güne manuel odak veya ders planı ekleyebilirsin. Koçum sohbeti üzerinden tek dokunuşla otomatik çok günlük plan oluşturma ise Koçum Pro özelliğidir.',
    },
    {
      id: 'trial-exams',
      category: 'curriculum',
      examOnly: true,
      question: 'Deneme sınavı analizi nasıl kaydedilir?',
      answer:
        'Denemelerim sayfasından katıldığın LGS veya YKS denemelerinin ders bazlı doğru/yanlışlarını kaydedip net gelişimini ve tahmini puanını takip edebilirsin.',
    },
    {
      id: 'password-change',
      category: 'account',
      question: 'Parolamı nasıl değiştirebilirim veya sıfırlayabilirim?',
      answer:
        'Ayarlar > Hesap bölümünden mevcut ve yeni parolanı girerek anında güncelleyebilirsin. Parolanı unuttuysan kayıtlı e-posta adresinden destek ekibimize yazabilirsin.',
    },
    {
      id: 'notification-settings',
      category: 'account',
      question: 'Bildirimlerimi nasıl yönetebilirim?',
      answer:
        'Ayarlar > Bildirim Tercihleri üzerinden tüm hatırlatmaları, seri koruma uyarılarını ve plan bildirimlerini dilediğin gibi açıp kapatabilirsin.',
    },
    {
      id: 'account-deletion',
      category: 'account',
      question: 'Hesabımı ve verilerimi nasıl silebilirim?',
      answer:
        'Ayarlar > Hesap İşlemleri > "Hesabı Sil" adımlarından hesabını ve tüm verilerini kalıcı olarak silebilirsin.',
    },
  ],
  en: [
    {
      id: 'xp-sources',
      category: 'level',
      question: 'How do I earn XP?',
      answer:
        'You earn XP by completing focus sessions (25 min = 15 XP, up to 6 sessions/day), daily check-ins (10 XP), 7-day streak bonuses (40 XP), and completing your planned sessions.',
    },
    {
      id: 'hard-cap',
      category: 'level',
      question: 'What is the daily XP cap?',
      answer:
        'To encourage a healthy and sustainable routine, daily XP is capped at 150 XP. You can keep focusing beyond the cap — your focus minutes are always recorded in your stats.',
    },
    {
      id: 'level-characters',
      category: 'level',
      question: 'How do levels and companions work?',
      answer:
        'There are 10 levels, each unlocking a unique Kocum character. As you build your focus habit and earn XP, you climb from Level 1 to Level 10 and unlock Star Tiers.',
    },
    {
      id: 'focus-mode',
      category: 'focus',
      question: 'How do Focus Mode and multi-session plans work?',
      answer:
        'Choose your focus length, number of sessions, and break duration on the Home screen and tap Start. Full-screen focus mode keeps distractions away and logs every completed block.',
    },
    {
      id: 'duo-mode',
      category: 'focus',
      question: 'How does Focus Together work?',
      answer:
        'Generate an invite code and send it to a friend to run the same plan side by side. Every new account gets 1 free room host; after that, hosting requires Kocum Pro. Free users can always join a Pro friend’s room with a code.',
    },
    {
      id: 'focus-streak',
      category: 'focus',
      question: 'How do streaks and bonuses work?',
      answer:
        'Completing at least one focus session each day grows your streak. Streaks of 7+ days grant +10% XP and 30+ days grant +20% XP.',
    },
    {
      id: 'curriculum-plan',
      category: 'curriculum',
      question: 'What is the difference between manual planning and Kocum auto-planning?',
      answer:
        'You can add manual focus plans for any day on the Plan tab. Automatic multi-day planning built by Kocum in chat is a Kocum Pro feature.',
    },
    {
      id: 'password-change',
      category: 'account',
      question: 'How can I change or reset my password?',
      answer:
        'Go to Settings > Account > Change Password to update it right away. If you forgot your password, email our support team from your registered address.',
    },
    {
      id: 'notification-settings',
      category: 'account',
      question: 'How do I manage notifications?',
      answer:
        'In Settings > Notifications you can toggle daily reminders, streak alerts, and study plan notifications anytime.',
    },
    {
      id: 'account-deletion',
      category: 'account',
      question: 'How can I delete my account and data?',
      answer:
        'Go to Settings > Account Actions > Delete Account to permanently remove your profile, focus history, and all data.',
    },
  ],
  de: [
    {
      id: 'xp-sources',
      category: 'level',
      question: 'Wie sammle ich XP?',
      answer:
        'Du erhältst XP für abgeschlossene Fokussitzungen (25 Min = 15 XP, bis zu 6/Tag), tägliche Check-ins (10 XP), 7-Tage-Serien-Boni (40 XP) und erledigte Pläne.',
    },
    {
      id: 'hard-cap',
      category: 'level',
      question: 'Was ist das tägliche XP-Limit?',
      answer:
        'Für einen gesunden Lernrhythmus liegt das Tageslimit bei 150 XP. Du kannst danach weiter fokussieren — deine Zeit wird weiterhin gezählt.',
    },
    {
      id: 'level-characters',
      category: 'level',
      question: 'Wie funktionieren Level und Charaktere?',
      answer:
        'Es gibt 10 Level mit jeweils einem eigenen Kocum-Charakter. Mit jeder Fokussitzung steigst du auf und schaltest ab Level 10 Sternstufen frei.',
    },
    {
      id: 'focus-mode',
      category: 'focus',
      question: 'Wie funktioniert der Fokusmodus?',
      answer:
        'Wähle auf dem Startbildschirm Dauer, Sitzungsanzahl und Pausenzeit. Im Vollbild-Fokusmodus bleibst du ungestört und jeder abgeschlossene Block wird gespeichert.',
    },
    {
      id: 'duo-mode',
      category: 'focus',
      question: 'Wie funktioniert Gemeinsam Fokussieren?',
      answer:
        'Erstelle einen Einladungscode und teile ihn mit einem Freund. Nach der Registrierung kannst du 1 Raum kostenlos starten; danach ist Kocum Pro nötig. Einem Pro-Raum kannst du jederzeit kostenlos per Code beitreten.',
    },
    {
      id: 'focus-streak',
      category: 'focus',
      question: 'Wie bleiben Serien (Streaks) erhalten?',
      answer:
        'Mindestens eine abgeschlossene Sitzung pro Tag hält deine Serie aktiv. Ab 7 Tagen gibt es +10 % XP, ab 30 Tagen +20 % XP.',
    },
    {
      id: 'curriculum-plan',
      category: 'curriculum',
      question: 'Was ist der Unterschied zwischen manuellem und automatischem Planen?',
      answer:
        'Im Plan-Tab kannst du jederzeit manuell Sitzungen anlegen. Automatische Mehrtagespläne über den Kocum-Chat sind Teil von Kocum Pro.',
    },
    {
      id: 'password-change',
      category: 'account',
      question: 'Wie ändere ich mein Passwort?',
      answer:
        'Unter Einstellungen > Konto > Passwort ändern kannst du es sofort aktualisieren. Bei vergessenem Passwort schreib uns von deiner registrierten E-Mail.',
    },
    {
      id: 'notification-settings',
      category: 'account',
      question: 'Wie verwalte ich Benachrichtigungen?',
      answer:
        'Unter Einstellungen > Benachrichtigungen kannst du alle Erinnerungen und Serien-Hinweise einzeln aktivieren oder deaktivieren.',
    },
    {
      id: 'account-deletion',
      category: 'account',
      question: 'Wie lösche ich mein Konto und meine Daten?',
      answer:
        'Unter Einstellungen > Kontoaktionen > Konto löschen kannst du dein Profil und alle Daten dauerhaft entfernen.',
    },
  ],
  fr: [
    {
      id: 'xp-sources',
      category: 'level',
      question: 'Comment gagner des XP ?',
      answer:
        'Tu gagnes des XP avec tes sessions de focus (25 min = 15 XP, jusqu’à 6/jour), ton check-in quotidien (10 XP), le bonus de série de 7 jours (40 XP) et tes plans terminés.',
    },
    {
      id: 'hard-cap',
      category: 'level',
      question: 'Quelle est la limite quotidienne d’XP ?',
      answer:
        'Pour garder un rythme sain, la limite quotidienne est de 150 XP. Tu peux continuer à te concentrer au-delà — tes minutes restent enregistrées.',
    },
    {
      id: 'level-characters',
      category: 'level',
      question: 'Comment fonctionnent les niveaux ?',
      answer:
        'Il existe 10 niveaux, chacun débloquant un personnage Kocum unique. En progressant jusqu’au niveau 10, tu débloques aussi les paliers Étoiles.',
    },
    {
      id: 'focus-mode',
      category: 'focus',
      question: 'Comment fonctionne le mode Focus ?',
      answer:
        'Choisis ta durée, le nombre de sessions et les pauses sur l’écran d’accueil. En plein écran, aucune distraction : chaque bloc complété est sauvegardé.',
    },
    {
      id: 'duo-mode',
      category: 'focus',
      question: 'Comment fonctionne Focus Ensemble ?',
      answer:
        'Crée un code d’invitation et partage-le à un ami. Chaque compte dispose d’1 création de salle gratuite ; ensuite, créer une salle nécessite Kocum Pro. Rejoindre la salle d’un ami Pro reste toujours gratuit.',
    },
    {
      id: 'focus-streak',
      category: 'focus',
      question: 'Comment conserver ma série ?',
      answer:
        'Termine au moins une session par jour. Dès 7 jours, tu gagnes +10 % d’XP ; dès 30 jours, +20 % d’XP.',
    },
    {
      id: 'curriculum-plan',
      category: 'curriculum',
      question: 'Quelle différence entre plan manuel et plan automatique ?',
      answer:
        'Tu peux créer des plans manuellement dans l’onglet Plan. La création automatique de plans sur plusieurs jours avec Kocum est réservée à Kocum Pro.',
    },
    {
      id: 'password-change',
      category: 'account',
      question: 'Comment modifier mon mot de passe ?',
      answer:
        'Va dans Paramètres > Compte > Changer le mot de passe. En cas d’oubli, contacte notre support depuis ton adresse enregistrée.',
    },
    {
      id: 'notification-settings',
      category: 'account',
      question: 'Comment gérer mes notifications ?',
      answer:
        'Dans Paramètres > Notifications, active ou désactive librement les rappels de plan et les alertes de série.',
    },
    {
      id: 'account-deletion',
      category: 'account',
      question: 'Comment supprimer mon compte et mes données ?',
      answer:
        'Va dans Paramètres > Actions du compte > Supprimer le compte pour effacer définitivement toutes tes données.',
    },
  ],
  es: [
    {
      id: 'xp-sources',
      category: 'level',
      question: '¿Cómo gano XP?',
      answer:
        'Ganas XP al completar sesiones de enfoque (25 min = 15 XP, hasta 6/día), check-in diario (10 XP), bonus de racha de 7 días (40 XP) y planes completados.',
    },
    {
      id: 'hard-cap',
      category: 'level',
      question: '¿Qué es el límite diario de XP?',
      answer:
        'Para mantener un ritmo saludable, el tope diario es de 150 XP. Puedes seguir enfocándote después y tu tiempo seguirá registrándose.',
    },
    {
      id: 'level-characters',
      category: 'level',
      question: '¿Cómo funcionan los niveles y personajes?',
      answer:
        'Hay 10 niveles y cada uno desbloquea un personaje Kocum propio. Al llegar al nivel 10 también desbloqueas los rangos de Estrellas.',
    },
    {
      id: 'focus-mode',
      category: 'focus',
      question: '¿Cómo funciona el modo Enfoque?',
      answer:
        'Elige duración, número de bloques y descansos desde Inicio. En pantalla completa evitas distracciones y cada bloque completado suma a tu progreso.',
    },
    {
      id: 'duo-mode',
      category: 'focus',
      question: '¿Cómo funciona Enfoque Juntos?',
      answer:
        'Crea un código de invitación y envíalo a un amigo. Tienes 1 sala gratuita al registrarte; después crear salas requiere Kocum Pro. Unirse con código a la sala de un amigo Pro es siempre gratis.',
    },
    {
      id: 'focus-streak',
      category: 'focus',
      question: '¿Cómo mantengo mi racha?',
      answer:
        'Completa al menos una sesión al día. Con 7+ días obtienes +10 % de XP y con 30+ días +20 % de XP.',
    },
    {
      id: 'curriculum-plan',
      category: 'curriculum',
      question: '¿Cuál es la diferencia entre plan manual y automático?',
      answer:
        'Puedes agregar planes manuales en la pestaña Plan. La planificación automática de varios días con Kocum es una función de Kocum Pro.',
    },
    {
      id: 'password-change',
      category: 'account',
      question: '¿Cómo cambio mi contraseña?',
      answer:
        'Ve a Ajustes > Cuenta > Cambiar contraseña. Si la olvidaste, escríbenos desde tu correo registrado.',
    },
    {
      id: 'notification-settings',
      category: 'account',
      question: '¿Cómo gestiono las notificaciones?',
      answer:
        'En Ajustes > Notificaciones puedes activar o desactivar recordatorios de plan y alertas de racha cuando quieras.',
    },
    {
      id: 'account-deletion',
      category: 'account',
      question: '¿Cómo elimino mi cuenta y datos?',
      answer:
        'Ve a Ajustes > Acciones de cuenta > Eliminar cuenta para borrar permanentemente tu perfil e historial.',
    },
  ],
  it: [
    {
      id: 'xp-sources',
      category: 'level',
      question: 'Come guadagno XP?',
      answer:
        'Guadagni XP completando sessioni di focus (25 min = 15 XP, fino a 6/giorno), check-in giornalieri (10 XP), bonus serie di 7 giorni (40 XP) e piani completati.',
    },
    {
      id: 'hard-cap',
      category: 'level',
      question: 'Cos’è il limite giornaliero di XP?',
      answer:
        'Per favorire un ritmo sano il tetto giornaliero è di 150 XP. Puoi continuare a studiare oltre il limite e i tuoi minuti vengono comunque salvati.',
    },
    {
      id: 'level-characters',
      category: 'level',
      question: 'Come funzionano livelli e personaggi?',
      answer:
        'Ci sono 10 livelli, ognuno con un personaggio Kocum dedicato. Raggiunto il livello 10 sblocchi anche i gradi Stella.',
    },
    {
      id: 'focus-mode',
      category: 'focus',
      question: 'Come funziona la modalità Focus?',
      answer:
        'Scegli durata, numero di sessioni e pause nella schermata Home. A schermo intero resti concentrato e ogni sessione completata si aggiunge alle statistiche.',
    },
    {
      id: 'duo-mode',
      category: 'focus',
      question: 'Come funziona Focus Insieme?',
      answer:
        'Crea un codice invito e condividilo con un amico. Dopo la registrazione hai 1 stanza gratuita; poi creare stanze richiede Kocum Pro. Unirsi con codice alla stanza di un amico Pro è sempre gratuito.',
    },
    {
      id: 'focus-streak',
      category: 'focus',
      question: 'Come mantengo la serie attiva?',
      answer:
        'Completa almeno una sessione al giorno. Da 7 giorni hai +10% XP, da 30 giorni +20% XP.',
    },
    {
      id: 'curriculum-plan',
      category: 'curriculum',
      question: 'Che differenza c’è tra piano manuale e automatico?',
      answer:
        'Puoi creare piani manuali nella scheda Piano. La pianificazione automatica su più giorni tramite Kocum è una funzione di Kocum Pro.',
    },
    {
      id: 'password-change',
      category: 'account',
      question: 'Come cambio la password?',
      answer:
        'Vai su Impostazioni > Account > Cambia password. Se l’hai dimenticata, scrivi al supporto dalla tua email registrata.',
    },
    {
      id: 'notification-settings',
      category: 'account',
      question: 'Come gestisco le notifiche?',
      answer:
        'In Impostazioni > Notifiche puoi attivare o disattivare promemoria di piano e avvisi sulla serie in qualsiasi momento.',
    },
    {
      id: 'account-deletion',
      category: 'account',
      question: 'Come elimino account e dati?',
      answer:
        'Vai su Impostazioni > Azioni account > Elimina account per rimuovere definitivamente profilo e cronologia.',
    },
  ],
  pt: [
    {
      id: 'xp-sources',
      category: 'level',
      question: 'Como ganho XP?',
      answer:
        'Você ganha XP ao concluir sessões de foco (25 min = 15 XP, até 6/dia), check-in diário (10 XP), bônus de sequência de 7 dias (40 XP) e planos concluídos.',
    },
    {
      id: 'hard-cap',
      category: 'level',
      question: 'O que é o limite diário de XP?',
      answer:
        'Para manter um ritmo saudável, o limite diário é de 150 XP. Você pode continuar focando depois disso e seu tempo continua sendo salvo.',
    },
    {
      id: 'level-characters',
      category: 'level',
      question: 'Como funcionam os níveis e personagens?',
      answer:
        'São 10 níveis, cada um com um personagem Kocum exclusivo. Ao chegar ao nível 10 você também desbloqueia os níveis Estrela.',
    },
    {
      id: 'focus-mode',
      category: 'focus',
      question: 'Como funciona o modo Foco?',
      answer:
        'Escolha duração, quantidade de blocos e pausas na tela inicial. Em tela cheia, sem distrações, cada sessão concluída soma ao seu progresso.',
    },
    {
      id: 'duo-mode',
      category: 'focus',
      question: 'Como funciona o Focar Juntos?',
      answer:
        'Gere um código de convite e envie ao seu amigo. Você tem 1 sala gratuita após o cadastro; depois, criar salas exige Kocum Pro. Entrar com código na sala de um amigo Pro é sempre gratuito.',
    },
    {
      id: 'focus-streak',
      category: 'focus',
      question: 'Como manter minha sequência?',
      answer:
        'Conclua pelo menos uma sessão por dia. A partir de 7 dias você ganha +10% de XP e a partir de 30 dias +20% de XP.',
    },
    {
      id: 'curriculum-plan',
      category: 'curriculum',
      question: 'Qual a diferença entre plano manual e automático?',
      answer:
        'Você pode criar planos manualmente na aba Plano. O planejamento automático de vários dias com o Kocum é exclusivo do Kocum Pro.',
    },
    {
      id: 'password-change',
      category: 'account',
      question: 'Como altero minha senha?',
      answer:
        'Vá em Configurações > Conta > Alterar senha. Se esqueceu, envie um e-mail ao suporte usando seu endereço cadastrado.',
    },
    {
      id: 'notification-settings',
      category: 'account',
      question: 'Como gerencio as notificações?',
      answer:
        'Em Configurações > Notificações você pode ativar ou desativar lembretes de plano e alertas de sequência a qualquer momento.',
    },
    {
      id: 'account-deletion',
      category: 'account',
      question: 'Como excluo minha conta e meus dados?',
      answer:
        'Vá em Configurações > Ações da conta > Excluir conta para remover permanentemente seu perfil e histórico.',
    },
  ],
  ru: [
    {
      id: 'xp-sources',
      category: 'level',
      question: 'Как зарабатывать XP?',
      answer:
        'XP начисляются за завершённые сессии фокуса (25 мин = 15 XP, до 6 в день), ежедневный вход (10 XP), бонус за 7-дневную серию (40 XP) и выполненные планы.',
    },
    {
      id: 'hard-cap',
      category: 'level',
      question: 'Что такое дневной лимит XP?',
      answer:
        'Чтобы поддерживать здоровый ритм, дневной лимит составляет 150 XP. Вы можете продолжать заниматься — время всё равно сохранится в статистике.',
    },
    {
      id: 'level-characters',
      category: 'level',
      question: 'Как работают уровни и персонажи?',
      answer:
        'В приложении 10 уровней, на каждом открывается свой персонаж Kocum. После 10 уровня открываются звёздные ранги.',
    },
    {
      id: 'focus-mode',
      category: 'focus',
      question: 'Как работает режим фокуса?',
      answer:
        'Выберите длительность, число сессий и перерывы на главном экране. В полноэкранном режиме ничто не отвлекает, а каждый блок сохраняется.',
    },
    {
      id: 'duo-mode',
      category: 'focus',
      question: 'Как работает «Фокус вместе»?',
      answer:
        'Создайте код приглашения и отправьте другу. После регистрации доступно 1 бесплатное создание комнаты; далее нужен Kocum Pro. Присоединиться по коду к комнате друга с Pro можно всегда бесплатно.',
    },
    {
      id: 'focus-streak',
      category: 'focus',
      question: 'Как сохранить серию (стрик)?',
      answer:
        'Завершайте хотя бы одну сессию в день. Серия от 7 дней даёт +10% XP, от 30 дней — +20% XP.',
    },
    {
      id: 'curriculum-plan',
      category: 'curriculum',
      question: 'Чем отличается ручной план от автоматического?',
      answer:
        'Ручные планы можно добавлять на вкладке «План». Автоматическое планирование на несколько дней в чате с Kocum доступно в Kocum Pro.',
    },
    {
      id: 'password-change',
      category: 'account',
      question: 'Как изменить пароль?',
      answer:
        'Откройте Настройки > Аккаунт > Сменить пароль. Если забыли пароль, напишите в поддержку с привязанной почты.',
    },
    {
      id: 'notification-settings',
      category: 'account',
      question: 'Как управлять уведомлениями?',
      answer:
        'В разделе Настройки > Уведомления можно отдельно включать и отключать напоминания о планах и сериях.',
    },
    {
      id: 'account-deletion',
      category: 'account',
      question: 'Как удалить аккаунт и данные?',
      answer:
        'Перейдите в Настройки > Действия с аккаунтом > Удалить аккаунт, чтобы безвозвратно удалить профиль и историю.',
    },
  ],
  pl: [
    {
      id: 'xp-sources',
      category: 'level',
      question: 'Jak zdobywać XP?',
      answer:
        'Zdobywasz XP za ukończone sesje skupienia (25 min = 15 XP, do 6 dziennie), codzienny check-in (10 XP), bonus za 7-dniową serię (40 XP) oraz zrealizowane plany.',
    },
    {
      id: 'hard-cap',
      category: 'level',
      question: 'Czym jest dzienny limit XP?',
      answer:
        'Dla zdrowego rytmu dzienny limit wynosi 150 XP. Możesz dalej się skupiać — Twój czas nadal zapisuje się w statystykach.',
    },
    {
      id: 'level-characters',
      category: 'level',
      question: 'Jak działają poziomy i postacie?',
      answer:
        'Jest 10 poziomów, a każdy odblokowuje nową postać Kocum. Po osiągnięciu poziomu 10 zdobywasz też poziomy Gwiazd.',
    },
    {
      id: 'focus-mode',
      category: 'focus',
      question: 'Jak działa tryb skupienia?',
      answer:
        'Wybierz czas, liczbę sesji i przerwy na ekranie głównym. Pełnoekranowy tryb eliminuje rozpraszacze i zapisuje każdy ukończony blok.',
    },
    {
      id: 'duo-mode',
      category: 'focus',
      question: 'Jak działa Skupienie razem?',
      answer:
        'Wygeneruj kod zaproszenia i wyślij znajomemu. Po rejestracji masz 1 darmowe utworzenie pokoju; potem potrzebujesz Kocum Pro. Dołączenie kodem do pokoju znajomego z Pro jest zawsze darmowe.',
    },
    {
      id: 'focus-streak',
      category: 'focus',
      question: 'Jak utrzymać serię?',
      answer:
        'Ukończ co najmniej jedną sesję dziennie. Seria 7+ dni daje +10% XP, a 30+ dni +20% XP.',
    },
    {
      id: 'curriculum-plan',
      category: 'curriculum',
      question: 'Czym różni się plan ręczny od automatycznego?',
      answer:
        'Ręczne plany dodasz w zakładce Plan. Automatyczne wielodniowe planowanie z Kocum to funkcja Kocum Pro.',
    },
    {
      id: 'password-change',
      category: 'account',
      question: 'Jak zmienić hasło?',
      answer:
        'Wejdź w Ustawienia > Konto > Zmień hasło. Jeśli nie pamiętasz hasła, napisz do wsparcia ze swojego adresu e-mail.',
    },
    {
      id: 'notification-settings',
      category: 'account',
      question: 'Jak zarządzać powiadomieniami?',
      answer:
        'W Ustawienia > Powiadomienia możesz dowolnie włączać i wyłączać przypomnienia o planach oraz seriach.',
    },
    {
      id: 'account-deletion',
      category: 'account',
      question: 'Jak usunąć konto i dane?',
      answer:
        'Wejdź w Ustawienia > Akcje konta > Usuń konto, aby trwale usunąć profil i całą historię.',
    },
  ],
  cs: [
    {
      id: 'xp-sources',
      category: 'level',
      question: 'Jak získám XP?',
      answer:
        'XP získáváš za dokončené bloky soustředění (25 min = 15 XP, až 6 denně), denní check-in (10 XP), bonus za 7denní sérii (40 XP) a splněné plány.',
    },
    {
      id: 'hard-cap',
      category: 'level',
      question: 'Co je denní limit XP?',
      answer:
        'Pro zdravý rytmus je denní strop 150 XP. Soustředit se můžeš dál — tvůj čas se do statistik stále ukládá.',
    },
    {
      id: 'level-characters',
      category: 'level',
      question: 'Jak fungují úrovně a postavy?',
      answer:
        'Je tu 10 úrovní a každá odemyká vlastní postavu Kocum. Na 10. úrovni navíc odemykáš Hvězdné stupně.',
    },
    {
      id: 'focus-mode',
      category: 'focus',
      question: 'Jak funguje režim soustředění?',
      answer:
        'Na domovské obrazovce zvol délku, počet bloků a pauzy. Celoobrazovkový režim tě udrží bez rušení a každý dokončený blok uloží.',
    },
    {
      id: 'duo-mode',
      category: 'focus',
      question: 'Jak funguje Soustředění spolu?',
      answer:
        'Vytvoř zvací kód a pošli ho kamarádovi. Po registraci máš 1 založení místnosti zdarma; pak je potřeba Kocum Pro. Připojit se kódem do místnosti kamaráda s Pro můžeš vždy zdarma.',
    },
    {
      id: 'focus-streak',
      category: 'focus',
      question: 'Jak si udržím sérii?',
      answer:
        'Dokonči alespoň jeden blok denně. Série 7+ dní dává +10 % XP a 30+ dní +20 % XP.',
    },
    {
      id: 'curriculum-plan',
      category: 'curriculum',
      question: 'Jaký je rozdíl mezi ručním a automatickým plánováním?',
      answer:
        'Ruční plány přidáš na kartě Plán. Automatické vícedenní plánování s Kocum je součástí Kocum Pro.',
    },
    {
      id: 'password-change',
      category: 'account',
      question: 'Jak změním heslo?',
      answer:
        'Jdi do Nastavení > Účet > Změnit heslo. Pokud jsi ho zapomněl, napiš nám z registrovaného e-mailu.',
    },
    {
      id: 'notification-settings',
      category: 'account',
      question: 'Jak spravuji oznámení?',
      answer:
        'V Nastavení > Oznámení můžeš kdykoli zapnout nebo vypnout připomínky plánů i upozornění na sérii.',
    },
    {
      id: 'account-deletion',
      category: 'account',
      question: 'Jak smažu účet a data?',
      answer:
        'V Nastavení > Akce účtu > Smazat účet trvale odstraníš svůj profil i celou historii.',
    },
  ],
  ja: [
    {
      id: 'xp-sources',
      category: 'level',
      question: 'XPはどうやって貯まりますか？',
      answer:
        '集中セッションの完了（25分＝15 XP、1日最大6回）、毎日のチェックイン（10 XP）、7日連続ボーナス（40 XP）、プラン達成でXPを獲得できます。',
    },
    {
      id: 'hard-cap',
      category: 'level',
      question: '1日のXP上限とは何ですか？',
      answer:
        '無理のない習慣づくりのため、1日のXP上限は150 XPです。上限後も集中時間はしっかり記録されます。',
    },
    {
      id: 'level-characters',
      category: 'level',
      question: 'レベルとキャラクターの仕組みは？',
      answer:
        '全10レベルがあり、レベルごとに専用のKocumキャラクターが解放されます。レベル10以降はスターランクにも挑戦できます。',
    },
    {
      id: 'focus-mode',
      category: 'focus',
      question: '集中モードはどう使いますか？',
      answer:
        'ホーム画面で時間・セッション数・休憩を選んでスタート。フルスクリーンで気が散らず、完了したセッションがすべて記録されます。',
    },
    {
      id: 'duo-mode',
      category: 'focus',
      question: '「一緒に集中」はどう使いますか？',
      answer:
        '招待コードを作って友達に送るだけで同じプランを同時進行できます。登録後1回は無料でルーム作成でき、その後はKocum Proが必要です。Proの友達のルームへのコード参加はいつでも無料です。',
    },
    {
      id: 'focus-streak',
      category: 'focus',
      question: '連続記録（ストリーク）の維持方法は？',
      answer:
        '毎日1回以上集中セッションを完了すると継続します。7日以上で+10%、30日以上で+20%のXPボーナスが付きます。',
    },
    {
      id: 'curriculum-plan',
      category: 'curriculum',
      question: '手動プランと自動プランの違いは？',
      answer:
        'プランタブから手動で予定を追加できます。Kocumとのチャットで複数日のプランを自動作成する機能はKocum Pro専用です。',
    },
    {
      id: 'password-change',
      category: 'account',
      question: 'パスワードを変更するには？',
      answer:
        '設定 > アカウント > パスワードを変更からすぐに更新できます。忘れた場合は登録メールアドレスからサポートまでご連絡ください。',
    },
    {
      id: 'notification-settings',
      category: 'account',
      question: '通知の管理方法は？',
      answer:
        '設定 > 通知から、リマインダーや連続記録アラートを自由にオン／オフできます。',
    },
    {
      id: 'account-deletion',
      category: 'account',
      question: 'アカウントとデータを削除するには？',
      answer:
        '設定 > アカウント操作 > アカウントを削除から、プロフィールと全履歴を完全に削除できます。',
    },
  ],
  ko: [
    {
      id: 'xp-sources',
      category: 'level',
      question: 'XP는 어떻게 얻나요?',
      answer:
        '집중 세션 완료(25분 = 15 XP, 하루 최대 6회), 매일 출석 체크(10 XP), 7일 연속 보너스(40 XP), 플랜 완료로 XP를 얻을 수 있어요.',
    },
    {
      id: 'hard-cap',
      category: 'level',
      question: '하루 XP 상한이 있나요?',
      answer:
        '건강한 학습 리듬을 위해 하루 최대 150 XP까지 적립돼요. 상한에 도달해도 집중 시간은 계속 통계에 기록돼요.',
    },
    {
      id: 'level-characters',
      category: 'level',
      question: '레벨과 캐릭터는 어떻게 동작하나요?',
      answer:
        '총 10개 레벨이 있으며 레벨마다 고유한 Kocum 캐릭터가 열려요. 레벨 10 이후에는 스타 등급도 달성할 수 있어요.',
    },
    {
      id: 'focus-mode',
      category: 'focus',
      question: '집중 모드는 어떻게 사용하나요?',
      answer:
        '홈에서 집중 시간, 세션 수, 휴식 시간을 선택하고 시작하세요. 전체 화면 집중 모드로 방해 없이 몰입하고 완료 기록을 남길 수 있어요.',
    },
    {
      id: 'duo-mode',
      category: 'focus',
      question: '함께 집중은 어떻게 이용하나요?',
      answer:
        '초대 코드를 만들어 친구에게 보내면 같은 플랜을 함께 진행할 수 있어요. 가입 후 1회는 무료로 방을 만들 수 있고, 이후에는 Kocum Pro가 필요해요. Pro 친구의 방에는 무료 사용자도 코드로 언제든 참여할 수 있어요.',
    },
    {
      id: 'focus-streak',
      category: 'focus',
      question: '연속 기록(스트릭)은 어떻게 유지하나요?',
      answer:
        '매일 최소 한 번의 집중 세션을 완료하면 이어져요. 7일 이상 +10% XP, 30일 이상 +20% XP 보너스가 적용돼요.',
    },
    {
      id: 'curriculum-plan',
      category: 'curriculum',
      question: '수동 플랜과 자동 플랜의 차이는 무엇인가요?',
      answer:
        '플랜 탭에서 원하는 날짜에 직접 일정을 추가할 수 있어요. Kocum 채팅에서 여러 날의 플랜을 자동 생성하는 기능은 Kocum Pro 전용이에요.',
    },
    {
      id: 'password-change',
      category: 'account',
      question: '비밀번호는 어떻게 바꾸나요?',
      answer:
        '설정 > 계정 > 비밀번호 변경에서 바로 바꿀 수 있어요. 잊어버렸다면 가입한 이메일로 고객지원에 문의해 주세요.',
    },
    {
      id: 'notification-settings',
      category: 'account',
      question: '알림은 어떻게 관리하나요?',
      answer:
        '설정 > 알림에서 플랜 리마인더와 연속 기록 알림을 원하는 대로 켜고 끌 수 있어요.',
    },
    {
      id: 'account-deletion',
      category: 'account',
      question: '계정과 데이터를 삭제하려면 어떻게 하나요?',
      answer:
        '설정 > 계정 작업 > 계정 삭제에서 프로필과 모든 기록을 영구적으로 삭제할 수 있어요.',
    },
  ],
};
