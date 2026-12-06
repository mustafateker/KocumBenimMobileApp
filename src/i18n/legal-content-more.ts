import { APP_OWNER, SUPPORT_EMAIL } from '@/lib/legal-constants';

import type { LegalBundle } from './legal-content';

export const LEGAL_CONTENT_MORE: Record<'pt' | 'ru' | 'pl' | 'cs' | 'ja' | 'ko', LegalBundle> = {
  pt: {
    lastUpdatedLabel: 'Última atualização',
    updatedDate: '15 de setembro de 2026',
    privacy: {
      title: 'Política de privacidade',
      subtitle: 'Como coletamos, usamos e protegemos seus dados',
      sections: [
        {
          heading: '1. Introdução',
          body:
            'O Kocum (“Aplicativo”) é seu companheiro pessoal de foco e planejamento para construir hábitos consistentes. Esta política explica quais dados coletamos, como os usamos e quais são seus direitos.',
        },
        {
          heading: '2. Dados coletados',
          body:
            'Dados da conta: e-mail, nome, apelido, modo/nível e senha criptografada (ou login via Apple / Google). Perfil de metas: objetivo de foco, meta diária, tom e e-mail parental opcional. Dados de uso: sessões de foco, planos, sequências e XP. Dispositivo: token de notificação e modelo básico.',
        },
        {
          heading: '3. Como usamos seus dados',
          body:
            'Usamos seus dados para criar e proteger sua conta, gerenciar sessões e planos, calcular relatórios e sequências, enviar lembretes ativados por você e manter o Aplicativo seguro.',
        },
        {
          heading: '4. Compartilhamento de dados',
          body:
            'Nunca vendemos seus dados nem os compartilhamos para marketing. O processamento é restrito a provedores de infraestrutura essenciais ou exigências legais.',
        },
        {
          heading: '5. Segurança e retenção',
          body:
            'Senhas são criptografadas e toda comunicação usa conexão segura. Mantemos seus dados enquanto a conta estiver ativa e os removemos permanentemente quando você exclui a conta em Configurações.',
        },
        {
          heading: '6. Serviços de terceiros, anúncios e assinaturas',
          body:
            'No plano gratuito, o Google AdMob exibe apenas anúncios não personalizados e adequados à idade, sem rastreamento entre apps. As assinaturas Kocum Pro são gerenciadas pela App Store ou Google Play (verificadas via RevenueCat); nunca armazenamos cartões. O PostHog ajuda a melhorar o app sem gravações de tela.',
        },
        {
          heading: '7. Seus direitos e contato',
          body:
            `Você tem direito de acessar, corrigir e excluir seus dados pessoais. Fale conosco a qualquer momento em ${SUPPORT_EMAIL}.`,
        },
      ],
    },
    terms: {
      title: 'Termos de uso',
      subtitle: 'Regras aceitas ao utilizar o aplicativo',
      sections: [
        {
          heading: '1. Aceitação',
          body:
            'Ao baixar ou usar o Kocum (“Aplicativo”), você concorda com estes Termos de uso. Se for menor de 18 anos, confirma ter autorização de um responsável legal.',
        },
        {
          heading: '2. Descrição do serviço',
          body:
            'O Kocum ajuda você a realizar sessões de foco, planejar estudos, focar com amigos e acompanhar seu progresso. O Aplicativo não oferece aconselhamento médico ou psicológico.',
        },
        {
          heading: '3. Segurança da conta e conduta',
          body:
            `Você é responsável pela confidencialidade da sua senha e pelas atividades da conta. Informe acessos não autorizados imediatamente para ${SUPPORT_EMAIL}.`,
        },
        {
          heading: '4. Propriedade intelectual',
          body:
            'Designs, logotipos, mascotes, textos e software pertencem ao Kocum. Seus planos e anotações continuam sendo seus.',
        },
        {
          heading: '5. Condições da assinatura Kocum Pro',
          body:
            'O cronômetro e o planejamento manual são gratuitos. O Kocum Pro (chat ilimitado com o Kocum, planejamento automático de vários dias, salas Focar Juntos ilimitadas, relatórios ilimitados e experiência 100% sem anúncios) está disponível como assinatura mensal ou anual com renovação automática na App Store ou Google Play. A renovação é automática salvo cancelamento com pelo menos 24 horas de antecedência nas configurações da loja.',
        },
        {
          heading: '6. Responsabilidade, alterações e contato',
          body:
            `O Aplicativo é fornecido “como está” e pode evoluir ao longo do tempo. Dúvidas? Escreva para ${SUPPORT_EMAIL}.`,
        },
      ],
    },
    disclosure: {
      title: 'Aviso de tratamento de dados',
      subtitle: 'Informações sobre o tratamento dos seus dados pessoais',
      sections: [
        {
          heading: '1. Controlador de dados',
          body:
            `Seus dados pessoais são tratados por ${APP_OWNER} (“Controlador”). Contato: ${SUPPORT_EMAIL}.`,
        },
        {
          heading: '2. Finalidades e dados tratados',
          body:
            'Tratamos dados de conta, metas, histórico de foco/planos e segurança (senha criptografada, token push) para operar sua conta, gerar estatísticas e cumprir obrigações legais.',
        },
        {
          heading: '3. Base legal e compartilhamento',
          body:
            'O tratamento baseia-se na execução do serviço e interesse legítimo de segurança. Compartilhamento limitado a provedores técnicos de hospedagem ou obrigação legal.',
        },
        {
          heading: '4. Direitos e solicitações',
          body:
            `Solicite acesso, correção ou exclusão enviando um e-mail do seu endereço cadastrado para ${SUPPORT_EMAIL}. Atendimento gratuito em até 30 dias.`,
        },
      ],
    },
    diagnostics: {
      menuLabel: 'Diagnóstico',
      title: 'Registros de erros',
      subtitle: 'Últimos 25 erros — para compartilhar com o suporte',
      emptyTitle: 'Nenhum erro registrado',
      emptySub: 'Se ocorrer algum erro no app, o código e os detalhes aparecerão aqui.',
      clearBtn: 'Limpar registros',
      showDetails: 'Mostrar detalhes técnicos',
      hideDetails: 'Ocultar detalhes',
    },
  },
  ru: {
    lastUpdatedLabel: 'Обновлено',
    updatedDate: '15 сентября 2026 г.',
    privacy: {
      title: 'Политика конфиденциальности',
      subtitle: 'Как мы собираем, используем и защищаем ваши данные',
      sections: [
        {
          heading: '1. Введение',
          body:
            'Kocum («Приложение») — ваш личный помощник для фокуса и планирования. Эта политика объясняет, какие персональные данные мы собираем, как их используем и какими правами вы обладаете.',
        },
        {
          heading: '2. Какие данные мы собираем',
          body:
            'Данные аккаунта: e-mail, имя, никнейм, режим/уровень и зашифрованный пароль (или вход через Apple / Google). Профиль целей: цель фокуса, дневная норма, стиль общения и необязательный e-mail родителя. Данные использования: сессии фокуса, планы, серии и XP. Устройство: push-токен и базовая модель.',
        },
        {
          heading: '3. Цели использования',
          body:
            'Мы используем данные для работы аккаунта, запуска сессий и планов, расчёта отчётов и серий, отправки выбранных вами напоминаний и обеспечения безопасности Приложения.',
        },
        {
          heading: '4. Передача данных',
          body:
            'Мы никогда не продаём ваши данные и не передаём их для маркетинга. Доступ имеют только ключевые инфраструктурные сервисы или госорганы по требованию закона.',
        },
        {
          heading: '5. Безопасность и хранение',
          body:
            'Пароли хранятся в зашифрованном виде, а передача защищена шифрованием. Данные хранятся, пока аккаунт активен, и безвозвратно удаляются при удалении аккаунта в Настройках.',
        },
        {
          heading: '6. Сторонние сервисы, реклама и подписки',
          body:
            'В бесплатной версии Google AdMob показывает только неперсонализированную рекламу без межприложенческого отслеживания. Подписки Kocum Pro оформляются через App Store или Google Play (проверка через RevenueCat); данные карт мы не храним. PostHog помогает улучшать интерфейс без записи экрана.',
        },
        {
          heading: '7. Ваши права и контакты',
          body:
            `Вы имеете право на доступ, исправление и удаление ваших данных. Напишите нам в любое время на ${SUPPORT_EMAIL}.`,
        },
      ],
    },
    terms: {
      title: 'Условия использования',
      subtitle: 'Правила использования приложения',
      sections: [
        {
          heading: '1. Принятие условий',
          body:
            'Скачивая или используя Kocum («Приложение»), вы принимаете эти Условия. Если вам меньше 18 лет, вы подтверждаете согласие родителей или законного представителя.',
        },
        {
          heading: '2. Описание сервиса',
          body:
            'Kocum помогает проводить сессии фокуса, составлять планы, заниматься вместе с друзьями и отслеживать прогресс. Приложение не оказывает медицинских или психологических услуг.',
        },
        {
          heading: '3. Безопасность аккаунта',
          body:
            `Вы несёте ответственность за сохранность пароля и действия в аккаунте. О подозрении на взлом сразу сообщите на ${SUPPORT_EMAIL}.`,
        },
        {
          heading: '4. Интеллектуальная собственность',
          body:
            'Дизайн, логотипы, персонажи, тексты и код принадлежат Kocum. Ваши планы и заметки остаются вашей собственностью.',
        },
        {
          heading: '5. Условия подписки Kocum Pro',
          body:
            'Базовый таймер и ручное планирование бесплатны. Kocum Pro (безлимитный чат с Kocum, автоматическое планирование на несколько дней, безлимитные комнаты «Фокус вместе», безлимитные отчёты и 100% без рекламы) доступен по ежемесячной или годовой автопродлеваемой подписке в App Store или Google Play. Подписка продлевается автоматически, если не отменена минимум за 24 часа до конца периода в настройках магазина.',
        },
        {
          heading: '6. Ответственность, изменения и контакты',
          body:
            `Приложение предоставляется «как есть» и может обновляться. По всем вопросам пишите на ${SUPPORT_EMAIL}.`,
        },
      ],
    },
    disclosure: {
      title: 'Уведомление об обработке данных',
      subtitle: 'Сведения об обработке ваших персональных данных',
      sections: [
        {
          heading: '1. Оператор данных',
          body:
            `Обработку персональных данных осуществляет ${APP_OWNER}. Контакт: ${SUPPORT_EMAIL}.`,
        },
        {
          heading: '2. Цели и категории данных',
          body:
            'Обрабатываются данные аккаунта, цели, история фокуса и планов, а также данные безопасности (зашифрованный пароль, push-токен) для работы сервиса, статистики и соблюдения закона.',
        },
        {
          heading: '3. Правовые основания и передача',
          body:
            'Обработка основана на исполнении пользовательского соглашения и законном интересе безопасности сервиса. Передача ограничена хостинг-провайдерами или требованиями закона.',
        },
        {
          heading: '4. Ваши права и обращения',
          body:
            `Запрос на доступ, исправление или удаление данных можно направить с вашей почты на ${SUPPORT_EMAIL}. Рассмотрение бесплатно в течение 30 дней.`,
        },
      ],
    },
    diagnostics: {
      menuLabel: 'Диагностика',
      title: 'Журнал ошибок',
      subtitle: 'Последние 25 ошибок — для отправки в поддержку',
      emptyTitle: 'Ошибок нет',
      emptySub: 'Если в приложении возникнет ошибка, её код и детали появятся здесь.',
      clearBtn: 'Очистить журнал',
      showDetails: 'Показать технические детали',
      hideDetails: 'Скрыть детали',
    },
  },
  pl: {
    lastUpdatedLabel: 'Ostatnia aktualizacja',
    updatedDate: '15 września 2026',
    privacy: {
      title: 'Polityka prywatności',
      subtitle: 'Jak zbieramy, wykorzystujemy i chronimy Twoje dane',
      sections: [
        {
          heading: '1. Wprowadzenie',
          body:
            'Kocum („Aplikacja”) to Twój osobisty towarzysz skupienia i planowania. Niniejsza polityka wyjaśnia, jakie dane osobowe zbieramy, jak ich używamy i jakie masz prawa.',
        },
        {
          heading: '2. Jakie dane zbieramy',
          body:
            'Dane konta: e-mail, imię, pseudonim, tryb/poziom i zaszyfrowane hasło (lub logowanie Apple / Google). Profil celów: cel skupienia, dzienny cel, ton i opcjonalny e-mail rodzica. Dane użycia: sesje skupienia, plany, serie i XP. Urządzenie: token push i podstawowy model.',
        },
        {
          heading: '3. Cele przetwarzania',
          body:
            'Używamy danych do prowadzenia konta, uruchamiania sesji i planów, obliczania raportów i serii, wysyłania wybranych przypomnień oraz zapewnienia bezpieczeństwa Aplikacji.',
        },
        {
          heading: '4. Udostępnianie danych',
          body:
            'Nigdy nie sprzedajemy Twoich danych ani nie udostępniamy ich w celach marketingowych. Dostęp mają jedynie niezbędni dostawcy infrastruktury lub organy, gdy wymaga tego prawo.',
        },
        {
          heading: '5. Bezpieczeństwo i przechowywanie',
          body:
            'Hasła są szyfrowane, a transmisja danych zabezpieczona. Dane przechowujemy przez czas aktywności konta; usunięcie konta w Ustawieniach trwale je kasuje.',
        },
        {
          heading: '6. Usługi zewnętrzne, reklamy i subskrypcje',
          body:
            'W planie darmowym Google AdMob wyświetla wyłącznie niespersonalizowane reklamy bez śledzenia między aplikacjami. Subskrypcje Kocum Pro rozliczają App Store lub Google Play (weryfikacja przez RevenueCat); nie przechowujemy kart płatniczych. PostHog wspiera analizę produktu bez nagrywania ekranu.',
        },
        {
          heading: '7. Twoje prawa i kontakt',
          body:
            `Zgodnie z RODO i obowiązującym prawem masz prawo dostępu, sprostowania i usunięcia danych. Napisz do nas na ${SUPPORT_EMAIL}.`,
        },
      ],
    },
    terms: {
      title: 'Warunki korzystania',
      subtitle: 'Zasady akceptowane podczas korzystania z aplikacji',
      sections: [
        {
          heading: '1. Akceptacja',
          body:
            'Pobierając lub używając Kocum („Aplikacja”), akceptujesz te Warunki. Osoby poniżej 18. roku życia potwierdzają zgodę rodzica lub opiekuna.',
        },
        {
          heading: '2. Opis usługi',
          body:
            'Kocum pomaga w sesjach skupienia, planowaniu dnia, nauce ze znajomymi i śledzeniu postępów. Aplikacja nie świadczy porad medycznych ani psychologicznych.',
        },
        {
          heading: '3. Bezpieczeństwo konta',
          body:
            `Odpowiadasz za poufność hasła i działania na koncie. Podejrzenie nieautoryzowanego dostępu zgłoś niezwłocznie na ${SUPPORT_EMAIL}.`,
        },
        {
          heading: '4. Własność intelektualna',
          body:
            'Projekty, logo, maskotki, teksty i oprogramowanie należą do Kocum. Twoje plany i notatki pozostają Twoją własnością.',
        },
        {
          heading: '5. Warunki subskrypcji Kocum Pro',
          body:
            'Podstawowy timer i ręczne planowanie są darmowe. Kocum Pro (nielimitowany czat z Kocum, automatyczne planowanie wielodniowe, nielimitowane pokoje Skupienie razem, nielimitowane raporty i 100% bez reklam) dostępny jest jako miesięczna lub roczna subskrypcja odnawiana automatycznie przez App Store lub Google Play. Możesz ją anulować co najmniej 24 h przed końcem okresu w ustawieniach sklepu.',
        },
        {
          heading: '6. Odpowiedzialność, zmiany i kontakt',
          body:
            `Aplikacja dostarczana jest w stanie „takim, jakim jest” i może się rozwijać. Pytania kieruj na ${SUPPORT_EMAIL}.`,
        },
      ],
    },
    disclosure: {
      title: 'Klauzula informacyjna o danych',
      subtitle: 'Informacje o przetwarzaniu Twoich danych osobowych',
      sections: [
        {
          heading: '1. Administrator danych',
          body:
            `Administratorem Twoich danych osobowych jest ${APP_OWNER}. Kontakt: ${SUPPORT_EMAIL}.`,
        },
        {
          heading: '2. Cele i zakres danych',
          body:
            'Przetwarzamy dane konta, cele, historię skupienia i planów oraz dane bezpieczeństwa (zaszyfrowane hasło, token push) w celu świadczenia usługi, tworzenia statystyk i realizacji obowiązków prawnych.',
        },
        {
          heading: '3. Podstawa prawna i odbiorcy',
          body:
            'Podstawą jest realizacja umowy oraz uzasadniony interes bezpieczeństwa usługi. Odbiorcami są wyłącznie dostawcy hostingu lub uprawnione organy.',
        },
        {
          heading: '4. Prawa i wnioski',
          body:
            `Wnioski o dostęp, poprawienie lub usunięcie danych wyślij ze swojego zarejestrowanego adresu na ${SUPPORT_EMAIL}. Realizacja bezpłatnie w ciągu 30 dni.`,
        },
      ],
    },
    diagnostics: {
      menuLabel: 'Diagnostyka',
      title: 'Dziennik błędów',
      subtitle: 'Ostatnie 25 błędów — do udostępnienia wsparciu',
      emptyTitle: 'Brak zapisanych błędów',
      emptySub: 'Jeśli wystąpi błąd, jego kod i szczegóły pojawią się tutaj.',
      clearBtn: 'Wyczyść dziennik',
      showDetails: 'Pokaż szczegóły techniczne',
      hideDetails: 'Ukryj szczegóły',
    },
  },
  cs: {
    lastUpdatedLabel: 'Poslední aktualizace',
    updatedDate: '15. září 2026',
    privacy: {
      title: 'Zásady ochrany soukromí',
      subtitle: 'Jak shromažďujeme, používáme a chráníme tvá data',
      sections: [
        {
          heading: '1. Úvod',
          body:
            'Kocum („Aplikace“) je tvůj osobní průvodce pro soustředění a plánování. Tyto zásady vysvětlují, jaké osobní údaje zpracováváme, proč a jaká máš práva.',
        },
        {
          heading: '2. Jaké údaje shromažďujeme',
          body:
            'Údaje účtu: e-mail, jméno, přezdívka, režim/úroveň a šifrované heslo (nebo přihlášení přes Apple / Google). Profil cílů: účel soustředění, denní cíl, tón a volitelný e-mail rodiče. Data využití: bloky soustředění, plány, série a XP. Zařízení: push token a základní model.',
        },
        {
          heading: '3. Účel zpracování',
          body:
            'Údaje slouží ke správě účtu, běhu bloků a plánů, výpočtu přehledů a sérií, zasílání zvolených připomínek a zabezpečení Aplikace.',
        },
        {
          heading: '4. Sdílení údajů',
          body:
            'Tvá data nikdy neprodáváme ani nesdílíme pro marketing. Přístup mají pouze nezbytní poskytovatelé infrastruktury nebo úřady ze zákona.',
        },
        {
          heading: '5. Zabezpečení a uchování',
          body:
            'Hesla jsou šifrována a přenos dat je zabezpečený. Data uchováváme po dobu aktivity účtu; po smazání účtu v Nastavení jsou trvale odstraněna.',
        },
        {
          heading: '6. Služby třetích stran, reklamy a předplatné',
          body:
            'V bezplatném tarifu zobrazuje Google AdMob pouze nepersonalizované reklamy bez sledování napříč aplikacemi. Předplatné Kocum Pro spravuje App Store nebo Google Play (ověřeno přes RevenueCat); platební karty neukládáme. PostHog pomáhá zlepšovat aplikaci bez záznamu obrazovky.',
        },
        {
          heading: '7. Tvá práva a kontakt',
          body:
            `Podle GDPR a platných zákonů máš právo na přístup, opravu i výmaz dat. Napiš nám kdykoli na ${SUPPORT_EMAIL}.`,
        },
      ],
    },
    terms: {
      title: 'Podmínky používání',
      subtitle: 'Pravidla, se kterými souhlasíš při používání aplikace',
      sections: [
        {
          heading: '1. Souhlas',
          body:
            'Stažením nebo používáním Kocum („Aplikace“) souhlasíš s těmito podmínkami. Pokud je ti méně než 18 let, potvrzuješ souhlas rodiče či zákonného zástupce.',
        },
        {
          heading: '2. Popis služby',
          body:
            'Kocum pomáhá se soustředěním, plánováním, společným učením s přáteli a sledováním pokroku. Aplikace nenahrazuje lékařské ani psychologické poradenství.',
        },
        {
          heading: '3. Bezpečnost účtu',
          body:
            `Odpovídáš za důvěrnost hesla a aktivity na účtu. Podezření na neoprávněný přístup ihned nahlas na ${SUPPORT_EMAIL}.`,
        },
        {
          heading: '4. Duševní vlastnictví',
          body:
            'Design, loga, maskoti, texty i software patří Kocum. Tvé vlastní plány a poznámky zůstávají tvým vlastnictvím.',
        },
        {
          heading: '5. Podmínky předplatného Kocum Pro',
          body:
            'Základní časovač a ruční plánování jsou zdarma. Kocum Pro (neomezený chat s Kocum, automatické vícedenní plánování, neomezené místnosti Soustředění spolu, neomezené přehledy a 100 % bez reklam) je k dispozici jako měsíční či roční automaticky obnovované předplatné v App Store nebo Google Play. Lze jej kdykoli zrušit alespoň 24 hodin před koncem období v nastavení obchodu.',
        },
        {
          heading: '6. Odpovědnost, změny a kontakt',
          body:
            `Aplikace je poskytována „tak jak je“ a může se průběžně vyvíjet. Dotazy zasílej na ${SUPPORT_EMAIL}.`,
        },
      ],
    },
    disclosure: {
      title: 'Informace o zpracování údajů',
      subtitle: 'Podrobnosti o zpracování tvých osobních údajů',
      sections: [
        {
          heading: '1. Správce údajů',
          body:
            `Správcem osobních údajů je ${APP_OWNER}. Kontakt: ${SUPPORT_EMAIL}.`,
        },
        {
          heading: '2. Účely a kategorie údajů',
          body:
            'Zpracováváme údaje účtu, cíle, historii soustředění/plánů a bezpečnostní údaje (šifrované heslo, push token) pro poskytování služby, výpočet statistik a splnění zákonných povinností.',
        },
        {
          heading: '3. Právní základ a předávání',
          body:
            'Zpracování vychází z plnění smlouvy a oprávněného zájmu na bezpečném provozu. Předávání je omezeno na poskytovatele hostingu nebo zákonnou povinnost.',
        },
        {
          heading: '4. Práva a žádosti',
          body:
            `Žádost o přístup, opravu nebo výmaz pošli ze své registrované adresy na ${SUPPORT_EMAIL}. Vyřízení zdarma do 30 dnů.`,
        },
      ],
    },
    diagnostics: {
      menuLabel: 'Diagnostika',
      title: 'Záznamy chyb',
      subtitle: 'Posledních 25 chyb — pro sdílení s podporou',
      emptyTitle: 'Žádné zaznamenané chyby',
      emptySub: 'Pokud aplikace narazí na chybu, její kód a detaily se zobrazí zde.',
      clearBtn: 'Vymazat záznamy',
      showDetails: 'Zobrazit technické detaily',
      hideDetails: 'Skrýt detaily',
    },
  },
  ja: {
    lastUpdatedLabel: '最終更新日',
    updatedDate: '2026年9月15日',
    privacy: {
      title: 'プライバシーポリシー',
      subtitle: '個人情報の収集・利用・保護について',
      sections: [
        {
          heading: '1. はじめに',
          body:
            'Kocum（以下「本アプリ」）は、毎日の集中習慣と計画づくりを支えるパーソナル・コンパニオンです。本ポリシーでは、取得する情報、利用目的、およびお客様の権利について説明します。',
        },
        {
          heading: '2. 取得する情報',
          body:
            'アカウント情報：メールアドレス、氏名、ニックネーム、モード／学年、暗号化されたパスワード（または Apple / Google ログイン情報）。目標プロフィール：集中目的、1日の目標時間、トーン、任意の保護者メール。利用データ：集中セッション、プラン、連続記録、XP。端末情報：プッシュ通知トークン、基本機種情報。',
        },
        {
          heading: '3. 利用目的',
          body:
            'アカウントの作成・認証、集中セッションやプランの提供、レポートや連続記録の算出、設定されたリマインダーの配信、およびアプリの安全性維持のために利用します。',
        },
        {
          heading: '4. 第三者提供',
          body:
            'マーケティング目的で個人情報を販売・共有することはありません。アプリ運営に必要なインフラ事業者または法令に基づく場合を除き、第三者へ提供しません。',
        },
        {
          heading: '5. セキュリティと保存期間',
          body:
            'パスワードは暗号化して保存し、通信もすべて暗号化されています。アカウントが有効な間データを保持し、設定からアカウントを削除すると完全に削除されます。',
        },
        {
          heading: '6. 外部サービス・広告・サブスクリプション',
          body:
            '無料プランでは Google AdMob により年齢に配慮した非パーソナライズ広告のみを表示し、アプリ間トラッキングは行いません。Kocum Pro の課金は App Store または Google Play を通じて行われ（RevenueCat で検証）、カード情報は保持しません。PostHog は画面録画を行わず製品改善にのみ利用します。',
        },
        {
          heading: '7. お客様の権利とお問い合わせ',
          body:
            `適用法令に基づき、個人情報の開示・訂正・削除を求めることができます。お問い合わせは ${SUPPORT_EMAIL} までご連絡ください。`,
        },
      ],
    },
    terms: {
      title: '利用規約',
      subtitle: '本アプリをご利用いただく際のルール',
      sections: [
        {
          heading: '1. 規約への同意',
          body:
            'Kocum（以下「本アプリ」）をダウンロードまたは利用することで、本規約に同意したものとみなされます。18歳未満の方は保護者の同意を得た上でご利用ください。',
        },
        {
          heading: '2. サービス内容',
          body:
            '本アプリは、集中タイマー、学習プラン作成、友達との一緒に集中、レポート管理を提供する生産性ツールです。医療や心理カウンセリングを行うものではありません。',
        },
        {
          heading: '3. アカウント管理と禁止事項',
          body:
            `パスワードの管理とアカウント上の利用はお客様の責任となります。不正アクセスの疑いがある場合は速やかに ${SUPPORT_EMAIL} へご連絡ください。`,
        },
        {
          heading: '4. 知的財産権',
          body:
            'デザイン、ロゴ、キャラクター、文章、ソフトウェアに関する権利は Kocum に帰属します。お客様が作成したプランやメモの権利はお客様に帰属します。',
        },
        {
          heading: '5. Kocum Pro サブスクリプション条件',
          body:
            '基本タイマーと手動プラン作成は無料です。Kocum Pro（Kocumとの無制限チャット、複数日の自動プラン作成、無制限の一緒に集中ルーム、無制限のレポート、完全広告非表示）は App Store または Google Play の月額・年額自動更新サブスクリプションとして提供されます。期間終了の24時間前までにストア設定で解約しない限り自動更新されます。',
        },
        {
          heading: '6. 免責・変更・お問い合わせ',
          body:
            `本アプリは現状有姿で提供され、機能は随時更新される場合があります。ご質問は ${SUPPORT_EMAIL} までご連絡ください。`,
        },
      ],
    },
    disclosure: {
      title: '個人データ取扱いに関する告知',
      subtitle: '個人データの処理に関する詳細情報',
      sections: [
        {
          heading: '1. データ管理者',
          body:
            `個人データは ${APP_OWNER} により適切に管理・処理されます。連絡先：${SUPPORT_EMAIL}`,
        },
        {
          heading: '2. 処理の目的とデータ項目',
          body:
            'アカウント情報、目標設定、集中・プラン履歴、セキュリティ情報（暗号化パスワード、通知トークン）をサービス提供、統計作成、法令遵守のために処理します。',
        },
        {
          heading: '3. 法的根拠と移転',
          body:
            '契約の履行および安全なサービス運営という正当な利益に基づき処理します。商業目的での第三者販売は行いません。',
        },
        {
          heading: '4. 権利行使と申請方法',
          body:
            `開示・訂正・削除のご請求は、登録メールアドレスから ${SUPPORT_EMAIL} 宛にお送りください。30日以内に無料で対応いたします。`,
        },
      ],
    },
    diagnostics: {
      menuLabel: '診断ログ',
      title: 'エラーログ',
      subtitle: '直近25件のエラー — サポート共有用',
      emptyTitle: '記録されたエラーはありません',
      emptySub: 'エラーが発生すると、コードと詳細がここに表示されます。',
      clearBtn: 'ログを消去',
      showDetails: '技術詳細を表示',
      hideDetails: '詳細を隠す',
    },
  },
  ko: {
    lastUpdatedLabel: '최종 업데이트',
    updatedDate: '2026년 9월 15일',
    privacy: {
      title: '개인정보 처리방침',
      subtitle: '개인정보를 수집·이용하고 보호하는 방법',
      sections: [
        {
          heading: '1. 소개',
          body:
            'Kocum(이하 “앱”)은 꾸준한 집중과 계획 습관을 돕는 개인 집중 파트너입니다. 본 방침은 수집하는 개인정보 항목, 이용 목적 및 이용자의 권리를 안내합니다.',
        },
        {
          heading: '2. 수집하는 정보',
          body:
            '계정 정보: 이메일, 이름, 닉네임, 모드/학년, 암호화된 비밀번호(또는 Apple / Google 로그인 정보). 목표 프로필: 집중 목적, 일일 목표 시간, 코칭 스타일, 선택 보호자 이메일. 이용 기록: 집중 세션, 플랜, 연속 기록, XP. 기기 정보: 푸시 알림 토큰 및 기본 기기 모델.',
        },
        {
          heading: '3. 이용 목적',
          body:
            '계정 생성 및 인증, 집중 세션과 플랜 제공, 리포트 및 연속 기록 계산, 선택한 알림 발송, 서비스 안전성 유지를 위해 사용합니다.',
        },
        {
          heading: '4. 제3자 제공',
          body:
            '마케팅 목적으로 개인정보를 판매하거나 공유하지 않습니다. 서비스 운영에 필수적인 인프라 제공업체 또는 법령상 의무가 있는 경우에만 처리됩니다.',
        },
        {
          heading: '5. 보안 및 보관 기간',
          body:
            '비밀번호는 암호화되어 저장되며 모든 통신은 암호화됩니다. 계정이 활성 상태인 동안 보관되며, 설정에서 계정을 삭제하면 모든 개인정보가 영구 삭제됩니다.',
        },
        {
          heading: '6. 외부 서비스, 광고 및 구독',
          body:
            '무료 플랜에서는 Google AdMob을 통해 연령에 적합한 비맞춤형 광고만 표시되며 앱 간 추적은 하지 않습니다. Kocum Pro 구독 결제는 App Store 또는 Google Play에서 처리되며(RevenueCat 검증) 결제 카드 정보는 저장하지 않습니다. PostHog는 화면 녹화 없이 사용성 개선에만 활용됩니다.',
        },
        {
          heading: '7. 이용자 권리 및 문의',
          body:
            `관련 법령에 따라 개인정보 열람·정정·삭제를 요청할 수 있습니다. 언제든 ${SUPPORT_EMAIL}로 문의해 주세요.`,
        },
      ],
    },
    terms: {
      title: '이용약관',
      subtitle: '앱 이용 시 동의하는 규칙',
      sections: [
        {
          heading: '1. 약관 동의',
          body:
            'Kocum(이하 “앱”)을 다운로드하거나 이용하면 본 약관에 동의한 것으로 간주됩니다. 만 18세 미만인 경우 보호자의 동의를 얻어 이용해야 합니다.',
        },
        {
          heading: '2. 서비스 내용',
          body:
            '앱은 집중 타이머, 일정 계획, 친구와 함께 집중, 리포트 및 기록 관리 기능을 제공합니다. 의료·심리 상담 서비스는 제공하지 않습니다.',
        },
        {
          heading: '3. 계정 보안 및 이용 수칙',
          body:
            `비밀번호 관리와 계정 내 활동에 대한 책임은 이용자에게 있습니다. 무단 접근이 의심되면 즉시 ${SUPPORT_EMAIL}로 알려 주세요.`,
        },
        {
          heading: '4. 지식재산권',
          body:
            '앱의 디자인, 로고, 캐릭터, 문구 및 소프트웨어에 대한 권리는 Kocum에 있습니다. 이용자가 작성한 플랜과 메모의 권리는 이용자에게 있습니다.',
        },
        {
          heading: '5. Kocum Pro 구독 안내',
          body:
            '기본 타이머와 수동 플랜 기능은 무료입니다. Kocum Pro(무제한 Kocum 채팅, 여러 날 자동 플랜, 무제한 함께 집중 방, 무제한 리포트 및 100% 광고 제거)는 App Store 또는 Google Play의 월간·연간 자동 갱신 구독으로 이용할 수 있습니다. 현재 기간 종료 최소 24시간 전에 스토어 설정에서 해지하지 않으면 자동 갱신됩니다.',
        },
        {
          heading: '6. 책임 제한, 변경 및 문의',
          body:
            `앱은 “있는 그대로” 제공되며 기능은 수시로 업데이트될 수 있습니다. 문의사항은 ${SUPPORT_EMAIL}로 연락해 주세요.`,
        },
      ],
    },
    disclosure: {
      title: '개인정보 처리 고지',
      subtitle: '개인정보 처리에 관한 상세 안내',
      sections: [
        {
          heading: '1. 개인정보 처리자',
          body:
            `개인정보는 ${APP_OWNER}에 의해 관련 법령에 따라 안전하게 처리됩니다. 문의: ${SUPPORT_EMAIL}.`,
        },
        {
          heading: '2. 처리 목적 및 항목',
          body:
            '계정 정보, 목표 설정, 집중·플랜 기록 및 보안 정보(암호화된 비밀번호, 푸시 토큰)를 서비스 제공, 통계 계산 및 법적 의무 이행을 위해 처리합니다.',
        },
        {
          heading: '3. 법적 근거 및 이전',
          body:
            '서비스 계약 이행과 안전한 운영이라는 정당한 이익을 근거로 처리하며, 상업적 목적으로 제3자에게 판매하지 않습니다.',
        },
        {
          heading: '4. 권리 행사 방법',
          body:
            `열람·정정·삭제 요청은 가입한 이메일에서 ${SUPPORT_EMAIL}로 보내 주세요. 30일 이내에 무료로 처리됩니다.`,
        },
      ],
    },
    diagnostics: {
      menuLabel: '진단 로그',
      title: '오류 로그',
      subtitle: '최근 25개 오류 — 고객지원 공유용',
      emptyTitle: '기록된 오류가 없어요',
      emptySub: '오류가 발생하면 코드와 상세 내용이 여기에 표시돼요.',
      clearBtn: '로그 지우기',
      showDetails: '기술 상세 보기',
      hideDetails: '상세 숨기기',
    },
  },
};
