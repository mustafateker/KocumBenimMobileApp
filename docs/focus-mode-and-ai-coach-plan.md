# Odak Modu, Yurt Dışı Deneyimi ve Akıllı AI Koç Planı

Bu belge, Koçum Benim uygulamasının **Sınav Öğrencisi (LGS / YKS / Okul)** ve **Kişisel Odak & Planlama (Yurt Dışı / Sınava Hazırlanmayan)** kullanıcılarına göre uçtan uca ayrıştırılması ve AI Koç'un her iki kitleye gerçek değer üretmesi için çalışma planıdır.

---

## 1. İki Kullanıcı Modu & Bölge Tespiti

Uygulamada tüm ekranlar, menüler ve AI Koç davranışı tek bir merkezi mod kararına bağlanır:
- **`exam` (Sınav / Okul Modu):** Türkiye'de olup `5–12. Sınıf` veya `Mezun` seçen kullanıcılar.
- **`focus` (Kişisel Odak & Planlama Modu):**
  - Yurt dışından gelen kullanıcılar (otomatik), **veya**
  - Türkiye'de olup onboarding'de **`Sınava Hazırlanmıyorum`** seçen (ya da sınıf seçmeden geçen) kullanıcılar.

### Bölge Tespiti (İzin / GPS / Ek Paket Gerektirmez)
- **Mobil (`isLikelyInTurkey()`):** `Intl.DateTimeFormat().resolvedOptions()` üzerinden saat dilimi (`Europe/Istanbul`, `Asia/Istanbul`) ve locale (`-TR`) kontrolü.
- **Backend (isteğe bağlı doğrulama):** Cloudflare `CF-IPCountry` başlığı.
- **Mod değiştirme özgürlüğü:** Yurt dışında yaşayan bir Türk öğrenci isterse **Profil → Bilgilerimi Düzenle** içinden **Sınav Modu**'na geçip sınıf seçebilir; Türkiye'deki bir kullanıcı da istediği zaman **Odak Modu**'na geçebilir.

---

## 2. Onboarding Akışı

### A. Yurt Dışı Kullanıcısı (`!isLikelyInTurkey()`)
`grade` (Sınıf) sorusu hiç gösterilmez; arka planda `grade = "Sınava Hazırlanmıyorum"` atanır.
- Akış: **Karşılama → Ad / Soyad → "Birlikte neye odaklanalım?" → Günlük Çalışma Süresi → "Sana nasıl eşlik edeyim?"**

### B. Türkiye Kullanıcısı (`isLikelyInTurkey()`)
- Akış: **Karşılama → Ad / Soyad → Sınıf Seçimi (`5–12. Sınıf`, `Mezun`, `Sınava Hazırlanmıyorum`)**
  - Sınıf seçerse → **Günlük Çalışma Süresi → "Sana nasıl eşlik edeyim?"**
  - `Sınava Hazırlanmıyorum` seçerse → **"Birlikte neye odaklanalım?" → Günlük Çalışma Süresi → "Sana nasıl eşlik edeyim?"**

### C. "Birlikte neye odaklanalım?" Seçenekleri
Onboarding soruları anket diliyle değil, doğrudan Koçum'un birinci tekil şahısta konuşmasıyla sorulur (*"Bana neyin peşinde olduğunu söyle, programını ona göre kurayım."*). Kullanıcı aşağıdaki 9 karttan birini seçer; altında isteğe bağlı **"Özel bir alanın var mı? (isteğe bağlı)"** metin kutusu bulunur (örn. *Python, İngilizce B2, Roman okuma, Tez yazımı*). Seçim + detay mevcut `student.goal` alanına kaydedilir (`"Yabancı Dil Öğrenmek: İngilizce B2"` gibi) — veritabanı şema değişikliği gerekmez.

| # | Odak Amacı | Alt Alan Örneği | AI Koç Yaklaşımı & Oturum Ritimleri |
|---|---|---|---|
| 1 | **Kitap Okuma Alışkanlığı** | *Roman, günde 30 sayfa, kurgu dışı* | 25 dk telefonsuz okuma + kısa özet/not bloğu, okuma serisi takibi |
| 2 | **Çalışma Alışkanlığı** | *Her gün düzenli masaya oturma* | Küçük, sürdürülebilir başlangıç blokları (25 dk), ertelemeyi kıran rutin |
| 3 | **Bir Konuda Uzmanlaşmak** | *Python, UI/UX, finans, gitar* | Öğrenme + aktif uygulama dengesi (1 blok teori + 1 blok pratik) |
| 4 | **Yabancı Dil Öğrenmek** | *İngilizce B2, Almanca, kelime/dinleme* | Kısa ve sık tekrar blokları (25–30 dk: kelime, okuma, dinleme) |
| 5 | **İş & Proje Odaklanması** | *Yazılım projesi, sunum, freelance iş* | Deep Work (45–50 dk derin odak blokları), büyük işi alt parçalara bölme |
| 6 | **Üniversite / Akademik Çalışma** | *Vize/final, tez yazımı, makale* | Okuma + özet çıkarma + yazım blokları (LGS/YKS jargonu olmadan) |
| 7 | **Telefon & Ertelemeyi Yenmek** | *Sosyal medyayı azaltma, dikkati toplama* | "Mikro başlangıç" (15–25 dk düşük sürtünmeli oturumlar), dikkat dağıtıcı kontrolü |
| 8 | **Yaratıcı Üretim & Yazma** | *İçerik üretimi, çizim, blog, müzik* | Kesintisiz üretim blokları (30–45 dk akış oturumları) + taslak/düzenleme |
| 9 | **Diğer (Kendim Yazayım)** | *Kullanıcının kendi yazdığı hedef* | Yazılan hedefe göre tamamen esnek kişisel odak planı |

- Kullanıcı **Profil → Bilgilerimi Düzenle** üzerinden amacını ve alt alanını istediği zaman güncelleyebilir (`PATCH /me`).

### D. Tasarım Uyumu (Mevcut Onboarding Görsel Dili)
Yeni eklenecek **`focusPurpose`** ve **`coachTone`** adımları mevcut onboarding bileşenleriyle birebir aynı tasarım sistemini kullanır:
- `StepProgress`, `StepHeader` (maskot + konuşma balonu), `GridOptionList`, `OnboardingInput`, `OnboardingPrimaryButton`, `OnboardingCardShadow` ve `OnboardingPalette` (`src/features/onboarding/parts.tsx`, `src/theme/tokens.ts`).
- Özel yeni UI kütüphanesi veya farklı tasarım dili eklenmez; mevcut kart gölgeleri, renkler ve tipografi korunur.

---

## 3. Ekranlar, Alt Sekmeler ve Menüler (Moda Göre Görünürlük Matrisi)

Mevcut durumda `Derslerim`, `Özel Derslerim` ve `Denemelerim` zaten `noExam` için gizleniyor; ancak **`Ödevlerim`** (hamburger menü), **`Sorularım`** (alt bar) ve **`Raporlar`** (konu/soru grafikleri) hâlâ görünüyor. Yeni matris:

### Alt Bar (Bottom Tab Bar) Yapısı
Her iki modda da 5 sekme korunur ve **Koçum** ortada (featured) kalır:
- **Sınav Modu (`exam`):** `Anasayfa` · `Planım` · `Koçum` · `Sorularım` · `Profil` *(mevcut yapı aynen korunur)*
- **Odak Modu (`focus`):** `Anasayfa` · `Planım` · `Koçum` · `İstatistiklerim` · `Profilim` *(`Sorularım` yerine odak metriklerine özel `İstatistiklerim` sekmesi gelir)*

| Alan / Ekran | Sınav Modu (`exam`) | Kişisel Odak Modu (`focus`) | Yapılacak Düzenleme |
|---|---|---|---|
| **Alt Bar: Anasayfa** | Görünür (sınav/görev + odak + plan) | Görünür (odak amacı + günlük odak + bugünün planı) | `focus` modunda sınav/ödev/soru kartları gizlenir; odak serisi, bugünkü bloklar ve hızlı "Odak Başlat" öne çıkar. |
| **Alt Bar: Planım** (`study-plan`) | Görünür (`konu`, `soru`, `deneme`, `pomodoro`) | Görünür (yalnızca `pomodoro`) | `focus` modunda yeni plan açıldığında amaca uygun varsayılan not önerisi gelir (ör. *Kitap Okuma*). |
| **Alt Bar: Koçum** (`ai-coach`) | Görünür (Sınav Koçu) | Görünür (Odak & Verimlilik Koçu) | Çift pre-prompt, ayrı özet kartı (**Odak Amacın**), ayrı hızlı çipler. |
| **Alt Bar: 4. Sekme** | **`Sorularım`** (`questions`) | **`İstatistiklerim`** (`stats`) | `exam` modunda mevcut `Sorularım` kalır; `focus` modunda `Sorularım` gizlenip yerine odak odaklı `İstatistiklerim` sekmesi gelir. |
| **Alt Bar: 5. Sekme** | **`Profil`** (`profile`) | **`Profilim`** (`profile`) | Sınav hedefleri gizlenir, "Odak Amacım" kartı ve düzenleme eklenir. |
| **Menü: Derslerim** (`/subjects`) | Görünür | **Gizli** (mevcut) | Korunur. |
| **Menü: Özel Derslerim** (`/lessons`) | Görünür | **Gizli** (mevcut) | Korunur. |
| **Menü: LGS/YKS Denemelerim** (`/mock-exams`) | 8. / 12. / Mezun için görünür | **Gizli** (mevcut) | Korunur. |
| **Menü: Ödevlerim** (`/student/tasks`) | Görünür | **Gizli** | `noExam` ise hamburger menüden kaldırılır (öğretmen ödevi yok). |
| **Menü: Raporlar & İstatistikler** (`/stats`) | Konu başarısı + soru + odak grafiği | **Özelleştirilmiş:** Odak süresi, 7 günlük ritim, seri, tamamlanan planlar | `focus` modunda "Ders / Konu Başarısı" ve "Doğru/Yanlış" bölümleri gizlenir; yalnızca odak metrikleri gösterilir. |
| **Menü: Çalışma Planım, Bildirimler, Ayarlar, Yardım** | Görünür | Görünür | Ortak ekranlar. |
| **Profil Soruları Popup'ı** (`profile-questions.ts`) | Lise, üni, bölüm, meslek, müfredat | Yalnızca odak/disiplin/motivasyon soruları | Sınav soruları `focus` modunda zaten atlanıyor; odak amacına uyumlu tutulur. |

---

## 4. Koçum: Çift Pre-Prompt & "Koçum'a Bırak" Önceliği

> **Marka, İsim & Doğal Dil Kuralı (Tüm Ekranlar ve 12 Dil):**
> - Kullanıcıya görünen hiçbir metinde **"AI"**, **"Yapay Zeka"**, **"AI Koç"**, **"Bot"** gibi teknik/robotik ifadeler kullanılmaz (`Koçum'a Bırak`, `Koçum Mesaj Hakkın`, `Sınırsız Koçum`).
> - **Özel isim tüm dillerde sabittir:** Türkçe'de **`Koçum`**, diğer tüm 11 dilde çevrilmeden özel isim olarak **`Kocum`** kullanılır (ör. EN: *"Ask Kocum"*, DE: *"Kocum fragen"*, KO: *"Kocum에게 맡기기"*).
> - **Doğal kendini tanıtma (tekrarsız, bağ kuran dil):** Koçum kendine *"yapay zeka"* veya *"koçun Koçum"* gibi yapay/tekrarlı ifadeler kullanmaz; doğrudan özel adıyla kendini tanıtıp kullanıcının amacına bağlanır:
>   - *Kitap Okuma Alışkanlığı:* *"Merhaba Ali, ben Koçum. Kitap okuma alışkanlığını birlikte oturtacağız."*
>   - *Yabancı Dil Öğrenmek (İngilizce B2):* *"Merhaba Ali, ben Koçum. İngilizce B2 hedefin için yanındayım."*
>   - *İş & Proje Odaklanması:* *"Merhaba Ali, ben Koçum. İş ve projelerine kesintisiz odaklanman için buradayım."*
>   - *Bir Konuda Uzmanlaşmak (Python):* *"Merhaba Ali, ben Koçum. Python yolculuğunda her gün adım adım ilerleyeceğiz."*
>   - *Sınav Modu (LGS / YKS):* *"Merhaba Ali, ben Koçum. Sınav hazırlığında ritmini birlikte kuracağız."*
>   - Diğer 11 dilde de aynı sıcak, doğal kalıp uygulanır (ör. EN: *"Hi Alex, I'm Kocum. Let's build your reading habit together."*).

### A. Plan Oluşturmada Öncelik: "Koçum'a Bırak"
Kullanıcı **"Çalışma / Odak planı oluştur"** dediğinde en üstteki 1. seçenek her zaman tek dokunuşluk otomatik plan olur:
1. **`Koçum'a Bırak (Hemen oluştur)`** *(öncelikli, tek tık)*
   - Ek soru sormadan doğrudan profildeki günlük süre + kullanıcı moduna göre **bugün ve yarın** için oturumları üretir, **Çalışma Planım**'a kaydeder ve bildirim tetikler.
   - `exam` modunda: zayıf konular + okulda gelinen konular + günlük süre bütçesi.
   - `focus` modunda: kullanıcının `student.goal` (odak amacı + alt alan) + son 7 günlük odak ritmi + günlük süre bütçesi.
2. **İsteğe Bağlı Özelleştirme:** Kullanıcı alttaki çiplerden seçerek ya da serbest yazarak belirli konu/iş/gün/süre belirtebilir.

### B. İki Ayrı Pre-Prompt & Guardrails (Birbirine Hiç Sızmaz)
Backend'de tek bir `is_no_exam_user(student)` kontrolü:
- **`exam` Pre-Prompt:** MEB/LGS/YKS müfredatı, eksik konular, doğru/yanlış analizi, deneme taktiği.
- **`focus` Pre-Prompt (Kişisel Odak & Verimlilik Koçu):**
  - Kullanıcının seçtiği **odak amacını ve alt alanını** (`student.goal`) sistem promptuna alır.
  - **Sınav, LGS, YKS, MEB, sınıf, müfredat, okul dersi, deneme** kelimeleri kesinlikle yasaktır.
  - **Guardrails (Doğal Yönlendirme):** Kitap okuma, kodlama, yabancı dil, proje, iş, tez, çizim, telefon detoksu ve alışkanlık konuları serbesttir; yalnızca prompt injection ve tamamen alakasız içerikler (bahis, magazin vb.) engellenir. Engelleme anında robotik *"Kapsam dışı"* yerine sıcak ve insani yönlendirme kullanılır (ör. *"Bunu başka zamana bırakalım Ali — bugün İngilizce B2 hedefin için kısa bir 25 dk yapalım mı?"*).
  - **Hızlı Soru Çipleri (`focus`):**
    1. `2 günlük odak planı oluştur`
    2. `Odak süremi değerlendir`
    3. `Ertelemeyi nasıl yenerim?`
    4. `Hedefimi oturumlara böl`
  - **Çalışma Planım Üretimi (`POST /me/ai-coach/study-plan`):**
    - `no_exam=True` olduğunda `student.goal` bilgisini Gemini'ye verir; üretilen her Pomodoro bloğunun `note` alanı kullanıcının amacına özel somut eylem içerir (ör. *"İngilizce B2: 25 dk aktif okuma ve yeni kelimeleri not alma"*).
    - Günlük toplam süre bütçesi sınırı her iki modda da kesin korunur.

---

## 5. Kişiselleştirilmiş AI Deneyimi (Mobil + Backend Uyumlu Mimari)

### 5.1. Koçluk Yaklaşımı (`coachTone`) — Onboarding ("Sana nasıl eşlik edeyim?") + Profil
Kullanıcı onboarding'in son adımında (ve sonradan **Profil → Bilgilerimi Düzenle / Ayarlar**'dan) Koçum'un kendisine nasıl eşlik etmesini istediğini seçer:

| Değer (`coachTone`) | Başlık | Açıklama (Onboarding Kartı) | Prompt Davranışı |
|---|---|---|---|
| `supportive` *(varsayılan)* | **Sakin ve Destekleyici** | Baskı yapmadan, adım adım yanımda ol | Sıcak, cesaretlendirici, yargılamayan dil; düşüşlerde küçük adım önerir. |
| `disciplined` | **Net ve Disiplinli** | Bahane dinleme, beni hedefe kilitle | Kararlı, net, sorumluluk hatırlatan üslup; aksiyonu doğrudan verir. |
| `concise` | **Kısa ve Direkt** | Uzatmadan sadece sıradaki adımı söyle | Minimum açıklama, madde madde net aksiyon; sohbeti kısa tutar. |

- **Backend sözleşmesi:**
  - `OnboardingDto` (`modules/users/dto/onboarding_dto.py`) ve `UpdateMeDto` (`modules/users/dto/update_me_dto.py`): opsiyonel `coachTone: Optional[Literal["supportive", "disciplined", "concise"]] = "supportive"`.
  - `usersDb` + `shape_user` (`modules/users/service.py`): `coachTone` alanı saklanır ve `/me` yanıtında döner.
  - `modules/ai_coach/prompts.py`: Hem Sınav Modu hem Odak Modu sistem promptuna `_coach_tone_instruction(coach_tone)` bloğu eklenir.
- **Mobil sözleşmesi:**
  - `Student` tipine `coachTone?: 'supportive' | 'disciplined' | 'concise' | null` eklenir (`src/lib/types.ts`).
  - `completeOnboarding` ve `profile-edit.ts` üzerinden gönderilir/güncellenir.

### 5.2. Davranış Odaklı Akıllı Kişiselleştirme (Otomatik Veri Akışı)
1. **Gerçek Odak Ritmi & En Verimli Saat (Sıfır Kullanıcı Zahmeti):**
   - **Backend (`modules/ai_coach/service.py`):** Son 14 günlük `focusSessionsDb` kayıtlarından kullanıcının:
     - En çok oturum tamamladığı saat dilimini (`sabah / öğlen / akşam / gece`),
     - Ortalama tamamladığı oturum süresini (sweet spot: ör. 25 dk mı 45 dk mı)
     otomatik hesaplar ve AI sistem promptuna + `student_generate_study_plan` bağlamına verir.
2. **Oturum Sonrası Samimi Kutlama + 1 Dokunuşluk Mini Check-in:**
   - **Mobil (`src/app/focus.tsx`):** Odak oturumu tamamlandığında önce kullanıcının adıyla kısa bir kutlama (*"Güzel iş çıkardın Ali, 25 dk tamam!"*), ardından 3 opsiyonel buton: *"Nasıl hissettin?"* → **`Akıcıydı`** (`smooth`) · **`Biraz zorladı`** (`hard`) · **`Dikkatim dağıldı`** (`distracted`).
   - **Backend (`CreateFocusSessionDto` + `focus_sessions/service.py`):** Opsiyonel `feedback` alanı kaydedilir; `ai_coach/service.py` son 7 günün check-in özetini prompta ekler (ör. `distracted` fazlaysa daha kısa bloklar, `hard` fazlaysa tekrar/destek önerisi).
3. **Proaktif Açılış & 15 dk "Seri Kurtarma" Mikro Oturumu:**
   - **Backend (`student_get_context`):** Günün saatine + bugün/dün odak verisine göre dinamik karşılama üretir (örn. akşam olmuş ve bugün 0 dk ise 15 dk seri kurtarma önerisi; dün plan yarım kaldıysa hafif telafi önerisi).
   - **Mobil (`ai-coach.tsx`):** Açılış mesajının altında tek dokunuşluk aksiyon çipi (örn. `15 dk seri kurtarma oturumu ekle`).
4. **Kişisel Tanıma Sinyalleri (`peakWindow` & `mainDistraction`):**
   - Onboarding sonrası ilk 1–2 günde (mevcut `profile-questions.ts` akışıyla, kullanıcıyı sıkmadan) veya Ayarlar'dan 2 kısa soru:
     - **En verimli zamanın:** `morning` (Sabah) · `afternoon` (Öğleden sonra) · `evening` (Akşam) · `night` (Gece)
     - **Seni en çok ne dağıtıyor:** `phone` (Telefon / Sosyal medya) · `starting` (Başlamakta zorlanma) · `boredom` (Çabuk sıkılma) · `fatigue` (Yorgunluk)
   - **Backend sözleşmesi:** `UpdateMeDto` + `usersDb` + `shape_user` üzerinde `peakWindow` ve `mainDistraction` saklanır; AI sistem promptu ve bildirim saatleri buna göre kişiselleştirilir.
5. **Sohbet Hafızası (`coachNotes` — maks. 8–10 kısa not):**
   - Kullanıcı sohbette rutin kısıtlarını veya tercihlerini yazdığında (ör. *"Salı günleri 30 dk müsaitim"*, *"Sabahları kitap okumayı seviyorum"*) backend bunu `usersDb.coachNotes` listesine kısa not olarak ekler (en fazla 10 not, eski olan düşer) ve sonraki tüm sohbet + planlarda hatırlar.
6. **Haftalık Kişisel Koç Özeti:**
   - Pazar akşamı / Pazartesi sabahı kullanıcının son 7 günlük odak süresi, artış oranı, en verimli saati ve tamamlama oranından 3 maddelik kişisel özet + *"Önümüzdeki 2 günün planını hazırlayayım mı?"* aksiyonu.

---

## 6. Gün İçi Akıllı Bildirimlerle İçeri Çekme Sistemi (Retention)

Genel *"Ders çalışmayı unutma"* veya soğuk sistem jargonu (*"seri uyarısı"*, *"mikro oturum"*, *"blok"*) içeren bildirimler yerine; kullanıcının **adına hitap eden, aktif dilinde (12 dil), odak amacına, seçtiği koç tonuna (`coachTone`) ve en verimli saatine (`peakWindow`)** özel 5 doğal davet:

| # | Bildirim Tetikleyicisi | Koşul & Doğal Metin Örneği | Hedef Ekran (Deep Link) |
|---|---|---|---|
| 1 | **Zirve Saat Daveti (Peak-Hour)** | Kullanıcının en verimli saat diliminde, henüz başlamadıysa — *"Ali, genelde bu saatte çok iyi odaklanıyorsun. Bugünkü kitap okuman için 25 dk ayıralım mı?"* | `/focus` veya `/student/study-plan` |
| 2 | **Günün Planı Hatırlatması** | Bugün Çalışma Planım'da bekleyen çalışma varsa gerçek adıyla — *"Bugünkü İngilizce B2 çalışman seni bekliyor, birlikte başlayalım mı?"* | `/student/study-plan` |
| 3 | **Akşam Seri Kurtarma** | Akşam (~20:30) o gün hâlâ `0 dk` ise — *"Ali, 6 gündür harika gidiyorsun. Bugünü boş geçmeyelim, sadece 15 dk yeter."* (`coachTone`'a göre uyarlanır) | `/student/ai-coach` (tek tık 15 dk başlangıç) |
| 4 | **2 Günlük Geri Çekme (Win-Back)** | 2 gün üst üste oturum yoksa — *"Ali, iki gündür masaya oturamadık, hiç sorun değil. Bugün 15 dk ile ritmi yavaşça geri alalım."* | `/focus` veya `/student/study-plan` |
| 5 | **Haftalık Özet & Yeni Plan Daveti** | Pazar akşamı — *"Bu hafta 3 sa 45 dk odaklandın Ali! Önümüzdeki 2 günü birlikte planlayalım mı?"* | `/student/ai-coach` |

### Moda Göre Bildirim Ayrımı & Samimi Çağırma Dili (`exam` vs. `focus`)
Yalnızca yeni retention tetikleyicileri değil, **uygulamadaki mevcut tüm rutin ve plan bildirimleri** (`routine-reminders.ts`, `plan-reminders.ts` ve sunucu push'ları) de kullanıcının moduna, adına, koç tonuna ve diline göre yeniden düzenlenir:
- **Sınav Modu (`exam`):** Sınav, deneme, soru/konu tekrarı ve çalışma planı bildirimleri samimi bir dille gelir:
  - *Örn:* *"Ali, bugün Matematik tekrarı için kısa bir 25 dk ayıralım mı? İlk adım en zoru, gerisi geliyor."*
  - *Örn:* *"Hafta sonu denemeni unutmayalım Ali, hazır olduğunda birlikte bakalım."*
- **Odak Modu (`focus`):** Sınav, deneme, müfredat, okul dersi ve ödev bildirimleri **tamamen kapatılır** (hiç kurulmaz); tüm çağrılar kullanıcının seçtiği **odak amacına** göre sıcak ve samimi gelir:
  - *Kitap Okuma:* *"Ali, kahveni al — bugünkü 25 dakikalık okuma molan seni bekliyor."*
  - *Yabancı Dil:* *"Ali, bugün İngilizce B2 için kısa bir 25 dk yapalım mı? Ritmi sıcak tutalım."*
  - *İş / Proje:* *"Ali, telefonları kenara koyup şu projeye 30 dk odaklanalım mı?"*
- **Temel Ton Kuralı (Tüm Bildirimler):** Emredici/resmi dil (*"Planını aksatma"*, *"Görevini tamamla"*) yerine **birlikte başlama daveti** (*"Birlikte başlayalım mı?"*, *"15 dk yeter, hazır mısın?"*) kullanılır.

### Spam Koruması & Akıllı İptal Kuralları
- **Hedef tamamlanınca iptal:** Kullanıcı o günkü hedef süresini doldurduğunda günün kalan hatırlatmaları **otomatik iptal edilir** (`syncSmartRetentionReminders`).
- **Günlük tavan:** Günde en fazla **2–3 bildirim**.
- **Sessiz saat:** `22:30 – 08:00` arasında hiçbir bildirim tetiklenmez.
- **Hibrit kurulum:**
  - **Yerel bildirimler (Mobil — `src/lib/smart-reminders.ts` + `plan-reminders.ts`):** Zirve saat daveti, plan bloğu hatırlatması ve akşam seri kurtarma cihazda anında güncellenir/iptal edilir (sunucu gecikmesi sıfır).
  - **Sunucu Push Bildirimleri (Backend — `modules/notifications/retention_service.py`):** 2 günlük Win-Back ve Pazar akşamı haftalık özet (uygulamayı 2 gündür açmayan kullanıcıya ulaşabilmek için FCM/Expo Push ile gönderilir).

---

## 7. Çoklu Dil / Lokalizasyon (i18n)

### Hedef Diller (12 Dil)
1. **Türkçe (`tr`)** — Varsayılan
2. **İngilizce (`en`)** — Global fallback (desteklenmeyen cihaz dilleri `en`'e düşer)
3. **Almanca (`de`)**
4. **Fransızca (`fr`)**
5. **İspanyolca (`es`)**
6. **İtalyanca (`it`)**
7. **Portekizce (`pt`)**
8. **Rusça (`ru`)**
9. **Polonyaca (`pl`)**
10. **Çekçe (`cs`)**
11. **Japonca (`ja`)**
12. **Korece (`ko`)**

### Lokalizasyon Mimarisi
- **Otomatik dil algılama:** Uygulama açılışında cihaz dili (`Intl.DateTimeFormat().resolvedOptions().locale`) okunur; listede varsa o dil, yoksa `en` seçilir.
- **Manuel dil seçimi:** **Ayarlar → Dil** üzerinden kullanıcı istediği zaman dili değiştirebilir (cihazda saklanır).
- **Kapsam:**
  - **Mobil arayüz:** Alt bar, menüler, onboarding (Odak Modu akışı), Çalışma Planım, Odak/Pomodoro sayacı, İstatistiklerim, Profil, Ayarlar, bildirim metinleri ve hata mesajları (`src/i18n/` altında hafif, sıfır-native-bağımlılıklı `t()` sözlük yapısı).
  - **AI Koç & Backend (Kesin Dil Kilidi — Strict Language Lock):**
    - Mobil her AI isteğinde aktif uygulama dilini (`locale` + `Accept-Language` başlığı, ör. `ko`, `ja`, `de`, `en`, `tr`) gönderir ve kullanıcının dili `usersDb.locale` alanında saklanır (arka plan push bildirimleri de bu dili kullanır).
    - **Kesin kural:** Uygulama dili örneğin **Korece (`ko`)** ise AI Koç'un tüm çıktıları (sohbet yanıtları, karşılama mesajı, Çalışma Planım özetleri, plan blok notları, hızlı soru çipleri, guardrail uyarıları ve bildirimler) **%100 Korece** olur; **asla Türkçe veya başka bir dil karışmaz**.
    - **Yedek (fallback) & Guardrail metinleri:** Gemini yanıt vermediğinde veya guardrail tetiklendiğinde dönen sabit backend metinleri de 12 dilde tanımlı olur (Türkçe sızıntısı olmaz, bilinmeyen dilde yalnızca `en`'e düşer).
    - **Mobil planlama sihirbazı:** Koçum'un sorduğu ara sorular ve hızlı seçim çipleri tamamen `src/i18n/` sözlüğünden gelir.
  - **Önceliklendirme:** Sınav Modu (`LGS / YKS / Maarif`) Türkiye'ye özel olduğu için Türkçe kalır; **Odak Modu (`focus`)** ve ortak ekranların tamamı tüm dillerde %100 çevrilmiş olur.

---

## 8. Karar Noktaları (Uygulamaya Geçmeden Önce Netleştirilecekler)

- [x] **Alt Bar (`focus` modu):** Netleştirildi — `Anasayfa` · `Planım` · `Koçum` · `İstatistiklerim` · `Profilim` (sınav modunda mevcut alt bar aynen korunacak).
- [x] **Yurt dışı dili:** Netleştirildi — Çoklu dil (i18n) 12 dil olarak planlandı (`tr`, `en`, `de`, `fr`, `es`, `it`, `pt`, `ru`, `pl`, `cs`, `ja`, `ko`).
- [x] **AI Kişiselleştirme & Onboarding Tonu:** Netleştirildi — `coachTone` onboarding'de mevcut tasarımla seçilecek + profilde değiştirilebilecek; odak ritmi, mini check-in, tanıma sinyalleri (`peakWindow`, `mainDistraction`), `coachNotes` ve proaktif açılış backend + mobil uyumlu kurulacak.
- [x] **Gün İçi Akıllı Bildirimler (Retention):** Netleştirildi — 5 tetikleyici (zirve saat, plan bloğu, seri kurtarma, 2 günlük win-back, haftalık özet) + spam koruması + sessiz saat + dil/ton uyumu.
- [ ] **Odak amaçları listesi:** Yukarıdaki 9 seçenekten eklemek / çıkarmak istediğin var mı?

---

## 9. Uygulama Fazları (Mobil + Backend Uyumlu Yol Haritası)

1. **Faz 1 — Veri Sözleşmesi & Backend Kişiselleştirme Altyapısı (`app-manager-backend`):**
   - `OnboardingDto`, `UpdateMeDto`, `users/service.py` → `coachTone`, `peakWindow`, `mainDistraction`, `coachNotes` desteği.
   - `CreateFocusSessionDto`, `focus_sessions/service.py` → opsiyonel `feedback` (`smooth | hard | distracted`) alanı.
   - `ai_coach/prompts.py` + `ai_coach/service.py` → `is_no_exam_user`, ayrı `FOCUS_COACH_SYSTEM_PERSONA`, `coachTone` üslup enjeksiyonu, `locale` dil desteği, odak ritmi/en verimli saat hesabı, check-in özeti, `coachNotes` çıkarımı, proaktif karşılama, esnek guardrail ve amaca özel `study-plan` üretimi + pytest & deploy.
2. **Faz 2 — Bölge, Odak Amacı & Koç Tonu Onboarding'i (Mobil):**
   - `student-mode.ts` (`isLikelyInTurkey`, `FOCUS_PURPOSE_OPTIONS`, `COACH_TONE_OPTIONS`, `formatFocusGoal` / `parseFocusGoal`).
   - `features/onboarding/data.ts` + `app/onboarding.tsx` → mevcut tasarımla `focusPurpose` ve `coachTone` adımları (yurt dışında `grade` atlanır).
   - `features/onboarding/profile-questions.ts` + `profile-edit.ts` → `peakWindow`, `mainDistraction`, odak amacı, koç tonu ve mod değiştirme.
3. **Faz 3 — Menü, Alt Bar & Ekran Ayrıştırması (Mobil):**
   - `student/_layout.tsx` → `focus` modunda `Anasayfa · Planım · Koçum · İstatistiklerim · Profilim`, `exam` modunda mevcut alt bar.
   - `hamburger-menu-context.tsx` → `focus` modunda `Ödevlerim` gizleme.
   - `stats.tsx` / `student/stats.tsx` → `focus` modunda yalnızca odak metrikleri; `student/index.tsx` ve `student/profile.tsx` cilalaması.
4. **Faz 4 — Mobil Koçum, "Koçum'a Bırak" & Mini Check-in:**
   - `ai-study-planner.ts` → 1. sırada tek tık **`Koçum'a Bırak (Hemen oluştur)`**.
   - `ai-coach.tsx` → kullanıcıya görünen tüm *"AI / Yapay Zeka"* metinlerinin **`Koçum`** olarak sadeleştirilmesi, `focus` modu üst özet kartı (**Odak Amacın**), proaktif açılış çipi (15 dk seri kurtarma dahil) ve `locale` aktarımı.
   - `focus.tsx` → oturum bitiminde 1 dokunuşluk mini check-in (`Akıcıydı / Zorlandım / Dikkatim dağıldı`).
5. **Faz 5 — Akıllı Gün İçi Bildirimler & Mevcut Bildirimlerin Yenilenmesi (Mobil + Backend):**
   - Mobil (`src/lib/smart-reminders.ts`, `routine-reminders.ts`, `plan-reminders.ts`, `notification-route.ts`): mevcut tüm rutin/plan bildirimlerinin samimi çağırma diliyle yenilenmesi, `focus` modunda sınav/deneme/müfredat bildirimlerinin kapatılması + zirve saat daveti, plan hatırlatması, akşam seri kurtarma (hedef dolunca otomatik iptal, günde maks. 2–3, sessiz saat koruması, `coachTone` + `locale` uyumlu).
   - Backend (`modules/notifications/retention_service.py` + `main.py` zamanlayıcı): 2 günlük Win-Back ve Pazar akşamı haftalık özet push bildirimleri (mod, isim, ton ve dil uyumlu).
6. **Faz 6 — Çoklu Dil / Lokalizasyon (12 Dil):**
   - `src/i18n/` altyapısı, **Ayarlar → Dil** seçicisi, tüm Odak Modu, bildirim şablonları ve ortak ekranların 12 dile çevirisi + AI Koç `locale` entegrasyonu.
7. **Faz 7 — Doğrulama:**
   - `npx tsc --noEmit`, `npm run lint`, backend `pytest`, simülatörde `exam` + `focus` + `coachTone` + akıllı bildirim + farklı dillerle uçtan uca test.
