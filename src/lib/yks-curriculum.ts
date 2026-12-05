import AsyncStorage from '@react-native-async-storage/async-storage';

import { foldTurkish, parseGradeNumber, type CurriculumUnit } from './maarif-curriculum';

/**
 * YKS (TYT / AYT) konu takibi.
 *
 * Okul müfredatından (Maarif) bağımsızdır: 12. sınıf ve mezun öğrenciler sınav
 * konularını kendi sıralarıyla çalıştığı için her konu tek tek "bitti" olarak
 * işaretlenir; "okulda geldiğim konu" gibi sıralı bir ilerleme yoktur.
 * İlerleme cihazda, öğrenci bazında tutulur.
 */

export type YksExam = 'tyt' | 'ayt';
export type YksAlan = 'sayisal' | 'esitagirlik' | 'sozel' | 'dil';

export type YksSubject = {
  /** Kalıcı anahtar — kayıtlı ilerleme bu anahtarla tutulur, değiştirme. */
  key: string;
  exam: YksExam;
  name: string;
  /** AYT dersinin sorulduğu puan türleri. TYT dersleri herkes için ortaktır. */
  alanlar?: YksAlan[];
  units: CurriculumUnit[];
};

export const YKS_EXAM_LABEL: Record<YksExam, string> = {
  tyt: 'TYT',
  ayt: 'AYT',
};

/** `short`: dar seçim çiplerinde gösterilen ad. */
export const YKS_ALAN_OPTIONS: { key: YksAlan; label: string; short: string }[] = [
  { key: 'sayisal', label: 'Sayısal', short: 'Sayısal' },
  { key: 'esitagirlik', label: 'Eşit Ağırlık', short: 'EA' },
  { key: 'sozel', label: 'Sözel', short: 'Sözel' },
  { key: 'dil', label: 'Dil', short: 'Dil' },
];

export const TYT_SUBJECTS: YksSubject[] = [
  {
    key: 'tyt-turkce',
    exam: 'tyt',
    name: 'Türkçe',
    units: [
      { name: 'Anlam Bilgisi', topics: ['Sözcükte Anlam', 'Deyimler ve Atasözleri', 'Cümlede Anlam'] },
      {
        name: 'Paragraf',
        topics: [
          'Paragrafta Anlatım Teknikleri',
          'Paragrafta Düşünceyi Geliştirme Yolları',
          'Paragrafta Yapı',
          'Paragrafta Konu ve Ana Düşünce',
          'Paragrafta Yardımcı Düşünce',
        ],
      },
      { name: 'Ses ve Yazım Bilgisi', topics: ['Ses Bilgisi', 'Yazım Kuralları', 'Noktalama İşaretleri'] },
      {
        name: 'Sözcük Bilgisi',
        topics: ['Sözcükte Yapı ve Ekler', 'İsimler', 'Zamirler', 'Sıfatlar', 'Zarflar', 'Edat, Bağlaç ve Ünlem'],
      },
      { name: 'Fiiller', topics: ['Fiilde Anlam (Kip ve Kişi)', 'Ek Fiil', 'Fiilimsiler', 'Fiilde Çatı'] },
      { name: 'Cümle Bilgisi', topics: ['Cümlenin Ögeleri', 'Cümle Türleri', 'Anlatım Bozuklukları'] },
    ],
  },
  {
    key: 'tyt-matematik',
    exam: 'tyt',
    name: 'Matematik',
    units: [
      {
        name: 'Sayılar',
        topics: [
          'Temel Kavramlar',
          'Sayı Basamakları',
          'Bölme ve Bölünebilme',
          'EBOB ve EKOK',
          'Rasyonel Sayılar',
          'Basit Eşitsizlikler',
          'Mutlak Değer',
          'Üslü Sayılar',
          'Köklü Sayılar',
        ],
      },
      {
        name: 'Cebir',
        topics: ['Çarpanlara Ayırma', 'Oran ve Orantı', 'Denklem Çözme', 'Polinomlar', 'İkinci Dereceden Denklemler'],
      },
      {
        name: 'Problemler',
        topics: [
          'Sayı Problemleri',
          'Kesir Problemleri',
          'Yaş Problemleri',
          'Hareket Problemleri',
          'İşçi Problemleri',
          'Yüzde Problemleri',
          'Kâr ve Zarar Problemleri',
          'Karışım Problemleri',
          'Grafik Problemleri',
          'Rutin Olmayan Problemler',
        ],
      },
      { name: 'Kümeler, Mantık ve Fonksiyonlar', topics: ['Kümeler ve Kartezyen Çarpım', 'Mantık', 'Fonksiyonlar'] },
      { name: 'Sayma, Olasılık ve Veri', topics: ['Permütasyon', 'Kombinasyon', 'Olasılık', 'Veri ve İstatistik'] },
    ],
  },
  {
    key: 'tyt-geometri',
    exam: 'tyt',
    name: 'Geometri',
    units: [
      {
        name: 'Üçgenler',
        topics: [
          'Doğruda ve Üçgende Açılar',
          'Dik Üçgen ve Pisagor Bağıntısı',
          'İkizkenar ve Eşkenar Üçgen',
          'Üçgende Açıortay',
          'Üçgende Kenarortay',
          'Üçgende Eşlik ve Benzerlik',
          'Üçgende Açı-Kenar Bağıntıları',
          'Üçgende Alan',
        ],
      },
      {
        name: 'Çokgenler ve Dörtgenler',
        topics: ['Çokgenler', 'Dörtgenler', 'Deltoid', 'Paralelkenar', 'Eşkenar Dörtgen', 'Dikdörtgen', 'Kare', 'Yamuk'],
      },
      { name: 'Çember ve Daire', topics: ['Çemberde Açı', 'Çemberde Uzunluk', 'Dairede Çevre ve Alan'] },
      { name: 'Analitik Geometri', topics: ['Noktanın Analitiği', 'Doğrunun Analitiği'] },
      { name: 'Katı Cisimler', topics: ['Prizmalar ve Küp', 'Silindir', 'Piramit ve Koni', 'Küre'] },
    ],
  },
  {
    key: 'tyt-fizik',
    exam: 'tyt',
    name: 'Fizik',
    units: [
      {
        name: 'Fizik ve Madde',
        topics: ['Fizik Bilimine Giriş', 'Madde ve Özellikleri', 'Isı, Sıcaklık ve Genleşme'],
      },
      { name: 'Basınç ve Kaldırma Kuvveti', topics: ['Katı ve Sıvı Basıncı', 'Gaz Basıncı', 'Kaldırma Kuvveti'] },
      { name: 'Kuvvet ve Hareket', topics: ['Hareket', 'Newton’un Hareket Yasaları', 'İş, Güç ve Enerji'] },
      {
        name: 'Elektrik ve Manyetizma',
        topics: ['Elektrostatik', 'Elektrik Akımı ve Devreler', 'Mıknatıslar ve Manyetizma'],
      },
      { name: 'Dalgalar', topics: ['Yay Dalgaları', 'Su Dalgaları', 'Ses Dalgaları', 'Deprem Dalgaları'] },
      {
        name: 'Optik',
        topics: ['Aydınlanma ve Gölge', 'Düzlem Ayna', 'Küresel Aynalar', 'Kırılma', 'Mercekler', 'Renkler'],
      },
    ],
  },
  {
    key: 'tyt-kimya',
    exam: 'tyt',
    name: 'Kimya',
    units: [
      { name: 'Kimya Bilimi ve Atom', topics: ['Kimya Bilimi', 'Atom ve Yapısı', 'Periyodik Sistem'] },
      {
        name: 'Kimyasal Etkileşimler',
        topics: ['Kimyasal Türler Arası Etkileşimler', 'Maddenin Halleri', 'Doğa ve Kimya'],
      },
      {
        name: 'Kimyasal Hesaplamalar',
        topics: ['Kimyanın Temel Kanunları', 'Mol Kavramı', 'Kimyasal Tepkimeler', 'Kimyasal Hesaplamalar'],
      },
      { name: 'Karışımlar ve Asit-Baz', topics: ['Karışımlar', 'Asitler, Bazlar ve Tuzlar', 'Kimya Her Yerde'] },
    ],
  },
  {
    key: 'tyt-biyoloji',
    exam: 'tyt',
    name: 'Biyoloji',
    units: [
      {
        name: 'Yaşam ve Temel Bileşenler',
        topics: [
          'Canlıların Ortak Özellikleri',
          'İnorganik Bileşikler',
          'Karbonhidratlar ve Lipitler',
          'Proteinler ve Enzimler',
          'Vitaminler, Nükleik Asitler ve ATP',
        ],
      },
      { name: 'Hücre', topics: ['Hücre ve Organeller', 'Hücre Zarından Madde Geçişleri'] },
      { name: 'Canlılar Dünyası', topics: ['Canlıların Sınıflandırılması', 'Canlı Âlemleri'] },
      {
        name: 'Hücre Bölünmeleri ve Kalıtım',
        topics: ['Mitoz ve Eşeysiz Üreme', 'Mayoz ve Eşeyli Üreme', 'Kalıtım'],
      },
      { name: 'Ekoloji', topics: ['Ekosistem Ekolojisi', 'Güncel Çevre Sorunları'] },
    ],
  },
  {
    key: 'tyt-tarih',
    exam: 'tyt',
    name: 'Tarih',
    units: [
      { name: 'Tarih Bilimi ve İlk Çağlar', topics: ['Tarih ve Zaman', 'İnsanlığın İlk Dönemleri', 'Orta Çağ’da Dünya'] },
      {
        name: 'Türk-İslam Tarihi',
        topics: [
          'İlk ve Orta Çağlarda Türk Dünyası',
          'İslam Medeniyetinin Doğuşu',
          'İlk Türk-İslam Devletleri',
          'Selçuklu Türkiyesi',
        ],
      },
      {
        name: 'Osmanlı Tarihi',
        topics: [
          'Beylikten Devlete Osmanlı Siyaseti',
          'Beylikten Devlete Osmanlı Medeniyeti',
          'Dünya Gücü Osmanlı',
          'Osmanlı Merkez Teşkilatı ve Toplum Düzeni',
        ],
      },
      {
        name: 'Milli Mücadele ve İnkılap Tarihi',
        topics: [
          'XX. Yüzyıl Başlarında Osmanlı Devleti ve Dünya',
          'Milli Mücadele’ye Hazırlık',
          'Kurtuluş Savaşı ve Antlaşmalar',
          'Atatürk İlkeleri ve İnkılaplar',
          'Atatürk Dönemi Dış Politika',
        ],
      },
    ],
  },
  {
    key: 'tyt-cografya',
    exam: 'tyt',
    name: 'Coğrafya',
    units: [
      {
        name: 'Doğal Sistemler',
        topics: [
          'Doğa ve İnsan',
          'Dünya’nın Şekli ve Hareketleri',
          'Coğrafi Konum',
          'Harita Bilgisi',
          'Atmosfer ve Sıcaklık',
          'Basınç ve Rüzgârlar',
          'Nem, Yağış ve Buharlaşma',
          'İklim Tipleri',
          'Yer’in Yapısı ve İç Kuvvetler',
          'Dış Kuvvetler',
          'Su, Toprak ve Bitki Örtüsü',
        ],
      },
      { name: 'Beşerî Sistemler', topics: ['Nüfus', 'Göç', 'Yerleşme', 'Ekonomik Faaliyetler'] },
      {
        name: 'Türkiye ve Çevre',
        topics: [
          'Türkiye’nin Yer Şekilleri',
          'Bölgeler ve Ülkeler',
          'Uluslararası Ulaşım Hatları',
          'Çevre ve Toplum',
          'Doğal Afetler',
        ],
      },
    ],
  },
  {
    key: 'tyt-felsefe',
    exam: 'tyt',
    name: 'Felsefe',
    units: [
      { name: 'Felsefeye Giriş', topics: ['Felsefeyi Tanıma', 'Felsefe ile Düşünme'] },
      {
        name: 'Felsefenin Temel Konuları',
        topics: [
          'Varlık Felsefesi',
          'Bilgi Felsefesi',
          'Bilim Felsefesi',
          'Ahlak Felsefesi',
          'Din Felsefesi',
          'Siyaset Felsefesi',
          'Sanat Felsefesi',
        ],
      },
    ],
  },
  {
    key: 'tyt-din',
    exam: 'tyt',
    name: 'Din Kültürü',
    units: [
      { name: 'İnanç ve İbadet', topics: ['Bilgi ve İnanç', 'İslam ve İbadet', 'Ahlak ve Değerler'] },
      {
        name: 'İslam ve Düşünce',
        topics: ['Allah İnsan İlişkisi', 'Hz. Muhammed (s.a.v.)', 'Vahiy ve Akıl', 'İslam Düşüncesinde Yorumlar'],
      },
      { name: 'Din ve Hayat', topics: ['Din, Kültür ve Medeniyet', 'İslam ve Bilim', 'Yaşayan Dinler'] },
    ],
  },
];

export const AYT_SUBJECTS: YksSubject[] = [
  {
    key: 'ayt-matematik',
    exam: 'ayt',
    name: 'Matematik',
    alanlar: ['sayisal', 'esitagirlik'],
    units: [
      {
        name: 'Fonksiyonlar ve Polinomlar',
        topics: [
          'Fonksiyonlar',
          'Polinomlar',
          'İkinci Dereceden Denklemler',
          'Karmaşık Sayılar',
          'Parabol',
          'Eşitsizlikler',
        ],
      },
      { name: 'Sayma ve Olasılık', topics: ['Permütasyon ve Kombinasyon', 'Binom Açılımı', 'Olasılık'] },
      {
        name: 'Trigonometri',
        topics: [
          'Trigonometrik Fonksiyonlar',
          'Toplam-Fark ve İki Kat Açı Formülleri',
          'Trigonometrik Denklemler',
        ],
      },
      { name: 'Üstel ve Logaritmik Fonksiyonlar', topics: ['Üstel Fonksiyonlar', 'Logaritma'] },
      { name: 'Diziler', topics: ['Gerçek Sayı Dizileri', 'Aritmetik Diziler', 'Geometrik Diziler'] },
      { name: 'Limit ve Süreklilik', topics: ['Limit', 'Süreklilik'] },
      {
        name: 'Türev',
        topics: ['Türev Alma Kuralları', 'Türevin Geometrik Yorumu', 'Türevin Uygulamaları (Maksimum-Minimum)'],
      },
      { name: 'İntegral', topics: ['Belirsiz İntegral', 'Belirli İntegral', 'İntegral ile Alan Hesabı'] },
    ],
  },
  {
    key: 'ayt-geometri',
    exam: 'ayt',
    name: 'Geometri',
    alanlar: ['sayisal', 'esitagirlik'],
    units: [
      {
        name: 'Üçgenler',
        topics: [
          'Doğruda ve Üçgende Açılar',
          'Dik ve Özel Üçgenler',
          'Üçgende Açıortay ve Kenarortay',
          'Üçgende Eşlik ve Benzerlik',
          'Üçgende Alan',
        ],
      },
      { name: 'Çokgenler ve Dörtgenler', topics: ['Çokgenler', 'Özel Dörtgenler'] },
      { name: 'Çember ve Daire', topics: ['Çemberde Açılar', 'Çemberde Uzunluk', 'Dairede Çevre ve Alan'] },
      {
        name: 'Analitik Geometri',
        topics: ['Noktanın Analitiği', 'Doğrunun Analitiği', 'Dönüşüm Geometrisi', 'Çemberin Analitiği'],
      },
      { name: 'Katı Cisimler', topics: ['Prizmalar', 'Piramitler', 'Silindir, Koni ve Küre'] },
    ],
  },
  {
    key: 'ayt-fizik',
    exam: 'ayt',
    name: 'Fizik',
    alanlar: ['sayisal'],
    units: [
      {
        name: 'Kuvvet ve Hareket',
        topics: [
          'Vektörler',
          'Bağıl Hareket',
          'Newton’un Hareket Yasaları',
          'Bir Boyutta Sabit İvmeli Hareket',
          'İki Boyutta Hareket (Atışlar)',
          'Enerji ve Hareket',
          'İtme ve Çizgisel Momentum',
          'Tork ve Denge',
          'Kütle Merkezi',
          'Basit Makineler',
        ],
      },
      {
        name: 'Elektrik ve Manyetizma',
        topics: [
          'Elektriksel Kuvvet ve Elektrik Alan',
          'Elektriksel Potansiyel',
          'Düzgün Elektrik Alan ve Sığa',
          'Manyetizma ve Elektromanyetik İndüklenme',
          'Alternatif Akım ve Transformatörler',
        ],
      },
      {
        name: 'Çembersel Hareket ve Salınımlar',
        topics: [
          'Düzgün Çembersel Hareket',
          'Dönme, Yuvarlanma ve Açısal Momentum',
          'Kütle Çekim ve Kepler Yasaları',
          'Basit Harmonik Hareket',
        ],
      },
      {
        name: 'Dalga Mekaniği',
        topics: ['Dalgalarda Kırınım, Girişim ve Doppler', 'Elektromanyetik Dalgalar'],
      },
      {
        name: 'Modern Fizik',
        topics: [
          'Atom Fiziğine Giriş ve Radyoaktivite',
          'Özel Görelilik',
          'Kuantum Fiziğine Giriş',
          'Fotoelektrik Olay ve Compton Saçılması',
          'Modern Fiziğin Teknolojideki Uygulamaları',
        ],
      },
    ],
  },
  {
    key: 'ayt-kimya',
    exam: 'ayt',
    name: 'Kimya',
    alanlar: ['sayisal'],
    units: [
      { name: 'Atom ve Gazlar', topics: ['Modern Atom Teorisi', 'Gazlar'] },
      { name: 'Çözeltiler', topics: ['Sıvı Çözeltiler ve Çözünürlük'] },
      {
        name: 'Tepkimelerde Enerji, Hız ve Denge',
        topics: [
          'Kimyasal Tepkimelerde Enerji',
          'Kimyasal Tepkimelerde Hız',
          'Kimyasal Tepkimelerde Denge',
          'Asit-Baz Dengesi',
          'Çözünürlük Dengesi',
        ],
      },
      {
        name: 'Kimya ve Elektrik',
        topics: ['Redoks Tepkimeleri', 'Elektrotlar ve Elektrokimyasal Hücreler', 'Elektroliz ve Korozyon'],
      },
      {
        name: 'Organik Kimya',
        topics: [
          'Karbon Kimyasına Giriş',
          'Hidrokarbonlar',
          'Fonksiyonel Gruplar',
          'Enerji Kaynakları ve Bilimsel Gelişmeler',
        ],
      },
    ],
  },
  {
    key: 'ayt-biyoloji',
    exam: 'ayt',
    name: 'Biyoloji',
    alanlar: ['sayisal'],
    units: [
      {
        name: 'İnsan Fizyolojisi',
        topics: [
          'Sinir Sistemi',
          'Endokrin Sistem',
          'Duyu Organları',
          'Destek ve Hareket Sistemi',
          'Sindirim Sistemi',
          'Dolaşım ve Bağışıklık Sistemi',
          'Solunum Sistemi',
          'Üriner Sistem',
          'Üreme Sistemi ve Embriyonik Gelişim',
        ],
      },
      { name: 'Ekoloji', topics: ['Komünite Ekolojisi', 'Popülasyon Ekolojisi'] },
      { name: 'Genden Proteine', topics: ['Nükleik Asitler', 'Genetik Şifre ve Protein Sentezi'] },
      {
        name: 'Canlılarda Enerji Dönüşümleri',
        topics: ['Canlılık ve Enerji (ATP)', 'Fotosentez', 'Kemosentez', 'Hücresel Solunum'],
      },
      {
        name: 'Bitki Biyolojisi',
        topics: ['Bitkilerin Yapısı', 'Bitkilerde Madde Taşınması', 'Bitkilerde Eşeyli Üreme'],
      },
      { name: 'Canlılar ve Çevre', topics: ['Canlılar ve Çevre İlişkisi'] },
    ],
  },
  {
    key: 'ayt-edebiyat',
    exam: 'ayt',
    name: 'Türk Dili ve Edebiyatı',
    alanlar: ['esitagirlik', 'sozel'],
    units: [
      {
        name: 'Edebiyata Giriş',
        topics: [
          'Anlam Bilgisi',
          'Güzel Sanatlar ve Edebiyat',
          'Şiir Bilgisi (Nazım Birimi, Ölçü, Uyak)',
          'Söz Sanatları',
        ],
      },
      {
        name: 'Edebi Türler',
        topics: ['Hikâye ve Roman', 'Tiyatro', 'Öğretici Metinler', 'Edebi Akımlar'],
      },
      {
        name: 'Türk Edebiyatı Dönemleri',
        topics: [
          'İslamiyet Öncesi Türk Edebiyatı',
          'Geçiş Dönemi Türk Edebiyatı',
          'Halk Edebiyatı',
          'Divan Edebiyatı',
          'Tanzimat Edebiyatı',
          'Servet-i Fünun Edebiyatı',
          'Fecr-i Âti Edebiyatı',
          'Milli Edebiyat Dönemi',
        ],
      },
      {
        name: 'Cumhuriyet ve Dünya Edebiyatı',
        topics: [
          'Cumhuriyet Dönemi Şiiri',
          'Cumhuriyet Dönemi Hikâye ve Romanı',
          'Cumhuriyet Dönemi Tiyatrosu',
          'Dünya Edebiyatı',
        ],
      },
    ],
  },
  {
    key: 'ayt-tarih1',
    exam: 'ayt',
    name: 'Tarih-1',
    alanlar: ['esitagirlik', 'sozel'],
    units: [
      {
        name: 'İlk Çağlar ve Türk-İslam Tarihi',
        topics: [
          'Tarih ve Zaman',
          'İnsanlığın İlk Dönemleri',
          'Orta Çağ’da Dünya',
          'İlk ve Orta Çağlarda Türk Dünyası',
          'İslam Medeniyetinin Doğuşu',
          'İlk Türk-İslam Devletleri',
          'Selçuklu Türkiyesi',
        ],
      },
      {
        name: 'Osmanlı Tarihi',
        topics: [
          'Beylikten Devlete Osmanlı',
          'Dünya Gücü Osmanlı',
          'Değişen Dünya Dengeleri Karşısında Osmanlı',
          'Uluslararası İlişkilerde Denge Stratejisi (1774-1914)',
          'Devrimler Çağında Osmanlı',
          'XX. Yüzyıl Başlarında Osmanlı Devleti ve Dünya',
        ],
      },
      {
        name: 'Milli Mücadele ve Cumhuriyet',
        topics: [
          'Milli Mücadele',
          'Atatürkçülük ve Türk İnkılabı',
          'İki Savaş Arası Dönemde Türkiye ve Dünya',
          'II. Dünya Savaşı Sürecinde Türkiye ve Dünya',
          'II. Dünya Savaşı Sonrasında Türkiye ve Dünya',
        ],
      },
    ],
  },
  {
    key: 'ayt-cografya1',
    exam: 'ayt',
    name: 'Coğrafya-1',
    alanlar: ['esitagirlik', 'sozel'],
    units: [
      { name: 'Doğal Sistemler', topics: ['Ekosistem', 'Biyoçeşitlilik', 'Madde Döngüleri ve Enerji Akışı'] },
      {
        name: 'Beşerî Sistemler',
        topics: ['Nüfus Politikaları', 'Türkiye’de Nüfus ve Yerleşme', 'Ekonomik Faaliyetler ve Doğal Kaynaklar'],
      },
      {
        name: 'Türkiye Ekonomisi',
        topics: [
          'Türkiye’de Tarım ve Hayvancılık',
          'Türkiye’de Madenler ve Enerji Kaynakları',
          'Türkiye’de Sanayi',
          'Türkiye’de Ulaşım, Ticaret ve Turizm',
        ],
      },
      {
        name: 'Küresel Ortam',
        topics: [
          'Kültür Bölgeleri ve Türk Kültürü',
          'Ülkeler Arası Etkileşim',
          'Jeopolitik Konum ve Çatışma Bölgeleri',
          'Küresel ve Bölgesel Örgütler',
        ],
      },
      { name: 'Çevre ve Toplum', topics: ['Çevre Sorunları ve Doğal Kaynaklar', 'Doğal Afetler'] },
    ],
  },
  {
    key: 'ayt-tarih2',
    exam: 'ayt',
    name: 'Tarih-2',
    alanlar: ['sozel'],
    units: [
      {
        name: 'Değişim Çağında Osmanlı',
        topics: [
          'Değişim Çağında Avrupa ve Osmanlı',
          'Devrimler Çağında Devlet-Toplum İlişkileri',
          'Sermaye ve Emek',
          'XIX. ve XX. Yüzyılda Gündelik Hayat',
        ],
      },
      {
        name: 'Çağdaş Türk ve Dünya Tarihi',
        topics: [
          'XX. Yüzyıl Başlarında Dünya',
          'İki Savaş Arası Dönem',
          'II. Dünya Savaşı',
          'Soğuk Savaş Dönemi',
          'Yumuşama Dönemi ve Sonrası',
          'Küreselleşen Dünya',
        ],
      },
    ],
  },
  {
    key: 'ayt-cografya2',
    exam: 'ayt',
    name: 'Coğrafya-2',
    alanlar: ['sozel'],
    units: [
      { name: 'Doğal Sistemler', topics: ['Ekosistemlerin Unsurları', 'Biyomlar'] },
      {
        name: 'Beşerî Sistemler',
        topics: [
          'Şehirlerin Fonksiyonları ve Etki Alanları',
          'Türkiye’de Nüfus Politikaları',
          'Doğal Kaynaklar ve Ekonomi',
        ],
      },
      {
        name: 'Küresel Ortam',
        topics: [
          'Türkiye’nin Jeopolitik Konumu',
          'Ülkeler ve Bölgeler',
          'Küresel Ticaret ve Turizm',
          'Bölgesel Kalkınma Projeleri',
        ],
      },
      { name: 'Çevre ve Toplum', topics: ['Çevresel Sorunlar ve Çözümleri', 'Doğal Afetler ve Korunma Yolları'] },
    ],
  },
  {
    key: 'ayt-felsefe',
    exam: 'ayt',
    name: 'Felsefe Grubu',
    alanlar: ['sozel'],
    units: [
      {
        name: 'Felsefe',
        topics: [
          'MÖ 6. Yüzyıl - MS 2. Yüzyıl Felsefesi',
          'MS 2. - 15. Yüzyıl Felsefesi',
          '15. - 17. Yüzyıl Felsefesi',
          '18. - 19. Yüzyıl Felsefesi',
          '20. Yüzyıl Felsefesi',
        ],
      },
      {
        name: 'Psikoloji',
        topics: [
          'Psikoloji Bilimini Tanıyalım',
          'Psikolojinin Temel Süreçleri',
          'Öğrenme, Bellek ve Düşünme',
          'Ruh Sağlığının Temelleri',
        ],
      },
      {
        name: 'Sosyoloji',
        topics: [
          'Sosyolojiye Giriş',
          'Birey ve Toplum',
          'Toplumsal Yapı',
          'Toplumsal Değişme ve Gelişme',
          'Toplum ve Kültür',
          'Toplumsal Kurumlar',
        ],
      },
      { name: 'Mantık', topics: ['Mantığa Giriş', 'Klasik Mantık', 'Mantık ve Dil', 'Sembolik Mantık'] },
    ],
  },
  {
    key: 'ayt-din',
    exam: 'ayt',
    name: 'Din Kültürü',
    alanlar: ['sozel'],
    units: [
      {
        name: 'Din Kültürü ve Ahlak Bilgisi',
        topics: [
          'Dünya ve Ahiret',
          'Kur’an’a Göre Hz. Muhammed',
          'Kur’an’da Bazı Kavramlar',
          'İnançla İlgili Meseleler',
          'Yahudilik ve Hristiyanlık',
          'Anadolu’da İslam',
          'İslam Düşüncesinde Tasavvufi Yorumlar',
          'Güncel Dinî Meseleler',
          'Hint ve Çin Dinleri',
        ],
      },
    ],
  },
  {
    key: 'ayt-ydt',
    exam: 'ayt',
    name: 'YDT İngilizce',
    alanlar: ['dil'],
    units: [
      {
        name: 'Grammar',
        topics: [
          'Tenses',
          'Modals',
          'Passive Voice',
          'If Clauses ve Wish',
          'Noun Clauses',
          'Relative Clauses',
          'Gerunds ve Infinitives',
          'Conjunctions ve Transitions',
          'Reported Speech',
          'Quantifiers ve Determiners',
          'Prepositions',
          'Comparisons',
        ],
      },
      {
        name: 'Soru Tipleri',
        topics: [
          'Vocabulary',
          'Cloze Test',
          'Sentence Completion',
          'Translation (İngilizce-Türkçe)',
          'Translation (Türkçe-İngilizce)',
          'Reading Comprehension',
          'Dialogue Completion',
          'Restatement (Paraphrase)',
          'Paragraph Completion',
          'Irrelevant Sentence',
        ],
      },
    ],
  },
];

const ALL_YKS_SUBJECTS = [...TYT_SUBJECTS, ...AYT_SUBJECTS];

/** TYT/AYT konu takibi 12. sınıf ve mezun (YKS dönemi) öğrencilere açılır. */
export function isYksStudent(gradeRaw?: string | number | null): boolean {
  if (gradeRaw === null || gradeRaw === undefined || gradeRaw === '') return false;
  return parseGradeNumber(gradeRaw) === 12;
}

/**
 * Liseyi bitirmiş (mezun) öğrenci: okulda ders görmediği için Maarif okul
 * konuları gösterilmez, yalnızca TYT/AYT konu takibi açılır.
 */
export function isMezunStudent(gradeRaw?: string | number | null): boolean {
  if (typeof gradeRaw !== 'string') return false;
  return foldTurkish(gradeRaw).includes('mezun');
}

export function getYksSubjects(exam: YksExam, alan: YksAlan | null): YksSubject[] {
  if (exam === 'tyt') return TYT_SUBJECTS;
  const target = alan ?? 'sayisal';
  return AYT_SUBJECTS.filter((s) => s.alanlar?.includes(target));
}

export function findYksSubject(key: string): YksSubject | undefined {
  return ALL_YKS_SUBJECTS.find((s) => s.key === key);
}

/** "TYT Matematik", "AYT Fizik" — plan ve ödev ekranlarında dersin kısa adı. */
export function yksSubjectLabel(subject: YksSubject): string {
  return `${YKS_EXAM_LABEL[subject.exam]} ${subject.name}`;
}

export function getYksSubjectTopics(subject: YksSubject): string[] {
  const seen = new Set<string>();
  const list: string[] = [];
  for (const unit of subject.units) {
    for (const topic of unit.topics) {
      if (!seen.has(topic)) {
        seen.add(topic);
        list.push(topic);
      }
    }
  }
  return list;
}

/**
 * Hedef bölüm / meslekten puan türünü tahmin eder; öğrenci AYT sekmesinde
 * istediği an değiştirebilir. Emin olunamazsa null döner.
 */
export function guessYksAlan(student?: {
  targetDepartment?: string | null;
  career?: string | null;
} | null): YksAlan | null {
  // Önce hedef bölüme, bulamazsa hayalindeki mesleğe bakılır.
  return guessAlanFromText(student?.targetDepartment) ?? guessAlanFromText(student?.career);
}

const ALAN_KEYWORDS: [YksAlan, string[]][] = [
  ['dil', ['ingiliz', 'mutercim', 'tercuman', 'cevirmen', 'filoloji', 'yabanci dil']],
  [
    'esitagirlik',
    [
      'hukuk',
      'avukat',
      'hakim',
      'savci',
      'psikolo',
      'isletme',
      'iktisat',
      'ekonom',
      'uluslararasi',
      'siyaset',
      'diplomat',
      'kamu yonetimi',
      'maliye',
      'bankaci',
      'finans',
      'muhasebe',
      'pazarlama',
      'rehberlik',
    ],
  ],
  ['sozel', ['tarih', 'cografya', 'gazetec', 'ilahiyat', 'sosyolog', 'felsefe', 'arkeolog', 'turk dili', 'edebiyat']],
  [
    'sayisal',
    [
      'muhendis',
      'tip',
      'doktor',
      'dis hekim',
      'eczaci',
      'veteriner',
      'mimar',
      'yazilim',
      'bilgisayar',
      'hemsire',
      'fizyoterap',
      'diyetisyen',
      'pilot',
      'biyolog',
      'kimyager',
      'fizikci',
      'matematik',
      'astronom',
      'veri bilim',
      'yapay zeka',
    ],
  ],
];

function guessAlanFromText(raw?: string | null): YksAlan | null {
  const text = foldTurkish(raw ?? '');
  if (!text.trim()) return null;
  for (const [alan, words] of ALAN_KEYWORDS) {
    if (words.some((w) => text.includes(w))) return alan;
  }
  return null;
}

// -----------------------------------------------------------------------------
// İlerleme kaydı (cihazda, öğrenci bazında)
// -----------------------------------------------------------------------------

export type YksProgress = {
  /** Ders anahtarı -> bitirilen konular. */
  completed: Record<string, string[]>;
  /** AYT için seçilen puan türü; seçilmediyse null. */
  alan: YksAlan | null;
};

export const EMPTY_YKS_PROGRESS: YksProgress = { completed: {}, alan: null };

const YKS_PROGRESS_KEY = 'kocumbenim.yks.topicProgress.v1';

function storageSlot(studentId?: number | null): string {
  return studentId ? String(studentId) : 'default';
}

function sanitizeProgress(raw: unknown): YksProgress {
  if (!raw || typeof raw !== 'object') return EMPTY_YKS_PROGRESS;
  const obj = raw as Partial<YksProgress>;
  const completed: Record<string, string[]> = {};
  if (obj.completed && typeof obj.completed === 'object') {
    for (const [key, list] of Object.entries(obj.completed)) {
      if (Array.isArray(list)) {
        completed[key] = list.filter((t): t is string => typeof t === 'string');
      }
    }
  }
  const alan = YKS_ALAN_OPTIONS.some((o) => o.key === obj.alan) ? (obj.alan as YksAlan) : null;
  return { completed, alan };
}

export async function loadYksProgress(studentId?: number | null): Promise<YksProgress> {
  try {
    const raw = await AsyncStorage.getItem(YKS_PROGRESS_KEY);
    if (!raw) return EMPTY_YKS_PROGRESS;
    const all = JSON.parse(raw);
    return sanitizeProgress(all?.[storageSlot(studentId)]);
  } catch {
    return EMPTY_YKS_PROGRESS;
  }
}

export async function saveYksProgress(progress: YksProgress, studentId?: number | null): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(YKS_PROGRESS_KEY);
    const all = raw ? JSON.parse(raw) : {};
    all[storageSlot(studentId)] = progress;
    await AsyncStorage.setItem(YKS_PROGRESS_KEY, JSON.stringify(all));
  } catch {
    // Depolama hatası ekranı bozmasın; bir sonraki değişiklikte tekrar denenir.
  }
}

export function isYksTopicDone(progress: YksProgress, subjectKey: string, topic: string): boolean {
  return progress.completed[subjectKey]?.includes(topic) ?? false;
}

export function toggleYksTopic(progress: YksProgress, subjectKey: string, topic: string): YksProgress {
  const list = progress.completed[subjectKey] ?? [];
  const next = list.includes(topic) ? list.filter((t) => t !== topic) : [...list, topic];
  return { ...progress, completed: { ...progress.completed, [subjectKey]: next } };
}

/** Bir ünitedeki konuların hepsini bitti ya da bitmedi yapar. */
export function setYksTopics(
  progress: YksProgress,
  subjectKey: string,
  topics: string[],
  done: boolean
): YksProgress {
  const list = progress.completed[subjectKey] ?? [];
  const next = done
    ? [...list, ...topics.filter((t) => !list.includes(t))]
    : list.filter((t) => !topics.includes(t));
  return { ...progress, completed: { ...progress.completed, [subjectKey]: next } };
}

export function countYksSubject(progress: YksProgress, subject: YksSubject): { done: number; total: number } {
  const topics = getYksSubjectTopics(subject);
  const doneSet = new Set(progress.completed[subject.key] ?? []);
  let done = 0;
  for (const t of topics) {
    if (doneSet.has(t)) done += 1;
  }
  return { done, total: topics.length };
}

export function countYksExam(
  progress: YksProgress,
  exam: YksExam,
  alan: YksAlan | null
): { done: number; total: number } {
  let done = 0;
  let total = 0;
  for (const subject of getYksSubjects(exam, alan)) {
    const c = countYksSubject(progress, subject);
    done += c.done;
    total += c.total;
  }
  return { done, total };
}
