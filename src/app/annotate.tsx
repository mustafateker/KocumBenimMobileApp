import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  Modal,
  PanResponder,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type GestureResponderEvent,
} from 'react-native';
import { KeyboardStickyView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Text as SvgText } from 'react-native-svg';

import { AppDialog } from '@/components/app-dialog';
import { GhostButton, IconButton, NeonButton, PressScale } from '@/components/button';
import { RewardChoiceModal } from '@/components/reward-choice-modal';
import { Txt } from '@/components/ui';
import { isRewardedAdReady, preloadRewardedAd, showRewardedAd } from '@/lib/ads';
import { trackEvent } from '@/lib/analytics';
import { createQuestion, getQuestions } from '@/lib/api';
import { logHandledError } from '@/lib/crash-reporter';
import { getSubjectNamesForGrade } from '@/lib/maarif-curriculum';
import { discardPhoto, localImageUri } from '@/lib/photo-store';
import { useSession, useStudent } from '@/lib/session';
import { ProOfferHost, useSubscription } from '@/lib/subscription';
import type { CanvasItem, Question } from '@/lib/types';
import {
  FREE_DAILY_AD_QUESTION_LIMIT,
  canAskQuestion,
  getFreeAdQuestionStatus,
  recordFreeAdQuestionSent,
  recordQuestionSent,
} from '@/lib/usage-limits';
import { Accent, Border, DetailAccent, Font, OnColor, Palette, Radius, Space, pillRadius } from '@/theme/tokens';

/** Kalem paleti — fotograf uzerinde okunakli kalsin diye doygun renkler. */
const PENS = ['#FF3B5C', '#2B7FFF', '#12C46A', '#FFB020', '#111827'];

type Tool = 'pen' | 'highlight' | 'text';

/** Pro: aylik hak; ad: odullu reklam izlendi; free: reklam hazir degildi, gunluk ucretsiz hak kullanildi. */
type SendMode = 'pro' | 'ad' | 'free';

const MONTHLY_LIMIT_ERROR = {
  message: 'Aylık soru gönderme limitinizi doldurdunuz (60/60). Yeni fatura döneminde limitiniz yenilenecektir.',
  code: 'QUESTION_QUOTA_EXCEEDED',
};

/** iOS'ta bir modal kapanirken ustune yenisi acilamaz. */
const waitForModalDismiss = () =>
  Platform.OS === 'ios' ? new Promise((r) => setTimeout(r, 300)) : Promise.resolve();

/** Ogrencinin kendi verisinden kisa kanit: "Bu hafta 4 soru gönderdin, 3 tanesi cevaplandı". */
function weeklyQuestionProof(list: Question[]): string | null {
  const since = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const week = list.filter((q) => Date.parse(q.createdAt) >= since);
  if (week.length === 0) return null;
  const answered = week.filter((q) => q.status === 'answered').length;
  return answered > 0
    ? `Bu hafta ${week.length} soru gönderdin, ${answered} tanesi cevaplandı`
    : `Bu hafta ${week.length} soru gönderdin`;
}

/** Kanit icin soru listesi; ag yavassa sayfayi bekletmeden kanitsiz acilir. */
async function loadQuestionProof(): Promise<string | null> {
  const timeout = new Promise<null>((r) => setTimeout(() => r(null), 1500));
  const proof = getQuestions()
    .then((list) => (Array.isArray(list) ? weeklyQuestionProof(list) : null))
    .catch(() => null);
  return Promise.race([proof, timeout]);
}

export default function Annotate() {
  const router = useRouter();
  const student = useStudent();
  const { refresh } = useSession();
  const { isPro, presentPaywall, openProOffer } = useSubscription();
  const insets = useSafeAreaInsets();

  const { uri = '' } = useLocalSearchParams<{ uri?: string }>();
  const subjects = useMemo(() => {
    const list = getSubjectNamesForGrade(student?.grade);
    return list && list.length > 0 ? list : ['Matematik', 'Türkçe', 'Fen Bilimleri', 'Sosyal Bilgiler', 'İngilizce'];
  }, [student?.grade]);
  const [selectedSubject, setSelectedSubject] = useState(() => subjects[0] || 'Matematik');

  const [tool, setTool] = useState<Tool>('pen');
  const [color, setColor] = useState(PENS[0]);
  const [items, setItems] = useState<CanvasItem[]>([]);
  const [current, setCurrent] = useState<string | null>(null);
  /** Dokunmalari alan kutunun olculeri. */
  const [box, setBox] = useState({ w: 1, h: 1 });
  const [photoAspect, setPhotoAspect] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadError, setUploadError] = useState<{ message: string; code: string } | null>(null);
  const [choiceModalOpen, setChoiceModalOpen] = useState(false);
  const [freeAdRemaining, setFreeAdRemaining] = useState<number>(FREE_DAILY_AD_QUESTION_LIMIT);
  const [adLoading, setAdLoading] = useState(false);
  const [adNotice, setAdNotice] = useState<string | null>(null);

  useEffect(() => {
    if (isPro) return;
    preloadRewardedAd(false);
    void getFreeAdQuestionStatus().then((s) => setFreeAdRemaining(s.remaining));
  }, [isPro]);

  /** Metin araci: dokunulan noktaya not birakma penceresi. */
  const [textDraft, setTextDraft] = useState<{ x: number; y: number; value: string } | null>(null);

  const strokeWidth = tool === 'highlight' ? 26 : 5;

  /**
   * Fotografin kutu icinde gercekten kapladigi dikdortgen ("contain"
   * yerlesimi). Cizimleri bu dikdortgenin uzayinda sakliyoruz: koordinatlar
   * boylece fotografa bagli kalir ve kucuk onizlemede kaymaz.
   */
  const frame = useMemo(() => {
    const aspect = photoAspect ?? box.w / box.h;
    const fitsWidth = box.w / box.h > aspect;
    const w = fitsWidth ? box.h * aspect : box.w;
    const h = fitsWidth ? box.h : box.w / aspect;
    return { w, h, x: (box.w - w) / 2, y: (box.h - h) / 2 };
  }, [box, photoAspect]);

  /**
   * Cizilmekte olan yol tek bir hareket boyunca yasar ve ref'te tutulur:
   * React Compiler memo'yu diledigi zaman yeniden hesaplayabildigi icin
   * kapanista tutulan yerel bir degisken cizginin ortasinda sifirlanabilirdi.
   * Ref erisimi render sirasinda yasak oldugundan hareket isleyicilerini
   * useCallback'e alip PanResponder'i onlardan kuruyoruz.
   */
  const pathRef = useRef('');

  const onGrant = useCallback(
    (e: GestureResponderEvent) => {
      // Not yazarken fotografa dokunmak klavyeyi kapatsin — geri tusuna
      // basmak zorunda kalinmasin.
      Keyboard.dismiss();
      const { locationX, locationY } = e.nativeEvent;
      pathRef.current = `M ${(locationX - frame.x).toFixed(1)} ${(locationY - frame.y).toFixed(1)}`;
      setCurrent(pathRef.current);
    },
    [frame.x, frame.y]
  );

  const onMove = useCallback(
    (e: GestureResponderEvent) => {
      const { locationX, locationY } = e.nativeEvent;
      pathRef.current += ` L ${(locationX - frame.x).toFixed(1)} ${(locationY - frame.y).toFixed(1)}`;
      setCurrent(pathRef.current);
    },
    [frame.x, frame.y]
  );

  const onRelease = useCallback(() => {
    const d = pathRef.current;
    pathRef.current = '';
    setCurrent(null);
    // Tek dokunus (cizgi olmayan) iz birakmasin.
    if (!d.includes('L')) return;

    const isHighlight = tool === 'highlight';
    setItems((prev) => [
      ...prev,
      { kind: 'stroke', d, color, width: isHighlight ? 26 : 5, highlight: isHighlight },
    ]);
  }, [tool, color]);

  // PanResponder.create isleyicileri yalnizca saklar, render sirasinda
  // cagirmaz; kural bunu bilemedigi icin ref iceren kapanislari riskli
  // sayiyor. Erisim gercekte yalnizca dokunma olaylarinda oluyor.
  const responder = useMemo(
    () =>
      // eslint-disable-next-line react-hooks/refs
      PanResponder.create({
        onStartShouldSetPanResponder: () => tool !== 'text',
        onMoveShouldSetPanResponder: () => tool !== 'text',
        onPanResponderGrant: onGrant,
        onPanResponderMove: onMove,
        onPanResponderRelease: onRelease,
      }),
    [tool, onGrant, onMove, onRelease]
  );

  const onCanvasPress = useCallback(
    (e: { nativeEvent: { locationX: number; locationY: number } }) => {
      if (tool !== 'text') return;
      Keyboard.dismiss();
      const { locationX, locationY } = e.nativeEvent;
      setTextDraft({ x: locationX - frame.x, y: locationY - frame.y, value: '' });
    },
    [tool, frame.x, frame.y]
  );

  const commitText = useCallback(() => {
    if (!textDraft) return;
    const value = textDraft.value.trim();
    if (value) {
      setItems((prev) => [
        ...prev,
        { kind: 'text', x: textDraft.x, y: textDraft.y, text: value, color },
      ]);
    }
    setTextDraft(null);
  }, [textDraft, color]);

  const undo = useCallback(() => setItems((prev) => prev.slice(0, -1)), []);
  const clear = useCallback(() => setItems([]), []);

  const submitQuestion = useCallback(
    async (mode: SendMode) => {
      if (saving || !uri) return;
      setSaving(true);
      try {
        const created = await createQuestion({
          imageUri: uri,
          strokes: { w: frame.w, h: frame.h, items },
          note: note.trim(),
          subject: selectedSubject,
        });
        trackEvent('question_submitted', {
          subject: selectedSubject,
          via_free_ad: mode === 'ad',
          send_mode: mode,
          has_note: note.trim().length > 0,
        });
        if (mode === 'pro') {
          await recordQuestionSent().catch(() => { });
        } else {
          // Reklam hazir olmasa da gunluk ucretsiz hak dusulur.
          await recordFreeAdQuestionSent().catch(() => { });
        }
        await refresh();
        // Sunucuda duruyor; yerel kopyayi tutmaya gerek yok.
        discardPhoto(uri);
        // Gonderdikten sonra kamera yerine listeye dus: ogrenci sorusunun
        // gittigini, durumunu ve tahmini cevap suresini gorsun.
        router.replace({
          pathname: '/student/questions',
          params: { mode: 'list', sent: String(created?.id ?? ''), subject: selectedSubject },
        });
        // `saving` bilerek sifirlanmiyor ve bu satirdan sonra state'e
        // dokunulmuyor: `router.replace` bu tam ekran modali sokmeye baslarken
        // ayni karede setState yapmak Fabric'i
        // "addViewAt: the specified child already has a parent" mount hatasina
        // (kirmizi ekran) dusuruyordu. Ekran zaten kapandigi icin bayragi
        // sifirlamaya gerek de yok.
      } catch (err) {
        // Mesaji ekrana bir metin satiri olarak basmiyoruz: alt panele sonradan
        // gorunur bir yazi eklemek ayni mount hatasini tetikliyor.
        const entry = logHandledError('QUESTION_UPLOAD', err);
        setUploadError({ message: entry.message, code: entry.code });
        setSaving(false);
      }
    },
    [saving, uri, frame.w, frame.h, items, note, selectedSubject, refresh, router]
  );

  /** Gunluk ucretsiz hak bitti: once baglama ozel fayda sayfasi (A/B), Pro olursa soruyu gonder. */
  const offerProForQuota = useCallback(async () => {
    const proof = await loadQuestionProof();
    const upgraded = await openProOffer('question_quota', {
      title: `Bugünkü ${FREE_DAILY_AD_QUESTION_LIMIT} ücretsiz sorunu kullandın`,
      subtitle: `Yarın ${FREE_DAILY_AD_QUESTION_LIMIT} hakkın yenilenir. Beklemek istemezsen Pro'yla devam edebilirsin.`,
      proof,
      primaryBenefit: 'questions',
      dismissLabel: 'Yarın devam ederim',
    });
    if (!upgraded) return;
    const proCheck = await canAskQuestion(true);
    if (!proCheck.allowed) {
      setUploadError(MONTHLY_LIMIT_ERROR);
      return;
    }
    await submitQuestion('pro');
  }, [openProOffer, submitQuestion]);

  const send = useCallback(async () => {
    if (saving || !uri) return;
    Keyboard.dismiss();

    if (!isPro) {
      const status = await getFreeAdQuestionStatus();
      setFreeAdRemaining(status.remaining);

      if (!status.canSendWithAd) {
        preloadRewardedAd(false);
        await offerProForQuota();
        return;
      }

      // Reklam hazir degilse ogrenciyi paywall'a itmek yerine soruyu reklamsiz gonder;
      // gunluk ucretsiz hak yine dusulur.
      if (!isRewardedAdReady()) {
        preloadRewardedAd(false);
        await submitQuestion('free');
        return;
      }

      setAdNotice(null);
      setChoiceModalOpen(true);
      return;
    }

    const check = await canAskQuestion(true);
    if (!check.allowed) {
      setUploadError(MONTHLY_LIMIT_ERROR);
      return;
    }

    await submitQuestion('pro');
  }, [saving, uri, isPro, offerProForQuota, submitQuestion]);

  const handleWatchAdAndSend = useCallback(async () => {
    if (adLoading || saving) return;
    const status = await getFreeAdQuestionStatus();
    setFreeAdRemaining(status.remaining);
    if (!status.canSendWithAd) {
      setChoiceModalOpen(false);
      await waitForModalDismiss();
      await offerProForQuota();
      return;
    }

    setAdLoading(true);
    setAdNotice(null);
    if (Platform.OS === 'ios') {
      setChoiceModalOpen(false);
      await new Promise((r) => setTimeout(r, 300));
    }
    const res = await showRewardedAd(false);
    setAdLoading(false);

    if (res.rewarded) {
      setChoiceModalOpen(false);
      await submitQuestion('ad');
      return;
    }

    if (res.reason === 'dismissed') {
      setAdNotice('Sorunu gönderebilmek için video reklamı sonuna kadar izlemen gerekiyor.');
      setChoiceModalOpen(true);
      return;
    }

    // Reklam acilamadiysa ogrencinin hatasi degil: paywall yerine soruyu reklamsiz gonder.
    setChoiceModalOpen(false);
    await waitForModalDismiss();
    await submitQuestion('free');
  }, [adLoading, saving, offerProForQuota, submitQuestion]);

  const handleUpgradeAndSend = useCallback(async () => {
    if (adLoading || saving) return;
    setChoiceModalOpen(false);
    await waitForModalDismiss();
    const upgraded = await presentPaywall('question_choice');
    if (!upgraded) return;

    const check = await canAskQuestion(true);
    if (!check.allowed) {
      setUploadError(MONTHLY_LIMIT_ERROR);
      return;
    }
    await submitQuestion('pro');
  }, [adLoading, saving, presentPaywall, submitQuestion]);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* Ust bar */}
      <View style={styles.topBar}>
        <IconButton icon="close" onPress={() => (router.canGoBack() ? router.back() : router.replace('/student'))} />
        <View style={styles.flex} />
        <PressScale onPress={send} disabled={saving} hapticStyle={Haptics.ImpactFeedbackStyle.Medium}>
          <View style={[styles.saveButton, saving && styles.saveButtonDisabled]}>
            <Txt variant="bodyStrong" color={OnColor}>
              {saving ? 'Gönderiliyor…' : 'Kaydet'}
            </Txt>
          </View>
        </PressScale>
      </View>

      <View style={styles.stage}>
        {/* Kanvas */}
        <View
          style={styles.canvas}
          onLayout={(e) => {
            const { width, height } = e.nativeEvent.layout;
            setBox({ w: width, h: height });
          }}
          onStartShouldSetResponder={() => tool === 'text'}
          onResponderRelease={onCanvasPress}
          {...(tool === 'text' ? {} : responder.panHandlers)}
        >
          {uri ? (
            <Image
              source={{ uri: localImageUri(uri) }}
              style={StyleSheet.absoluteFill}
              contentFit="contain"
              onLoad={(e) => {
                const { width, height } = e.source ?? {};
                if (width && height) setPhotoAspect(width / height);
              }}
            />
          ) : (
            <View style={styles.noPhoto}>
              <Ionicons name="image-outline" size={40} color={Palette.textFaint} />
              <Txt variant="small" color={Palette.textDim}>
                Fotoğraf yok
              </Txt>
            </View>
          )}

          <Svg
            style={{ position: 'absolute', left: frame.x, top: frame.y }}
            width={frame.w}
            height={frame.h}
            pointerEvents="none"
          >
            {items.map((item, i) =>
              item.kind === 'stroke' ? (
                <Path
                  key={i}
                  d={item.d}
                  stroke={item.color}
                  strokeWidth={item.width}
                  strokeOpacity={item.highlight ? 0.38 : 1}
                  strokeLinecap={item.highlight ? 'butt' : 'round'}
                  strokeLinejoin="round"
                  fill="none"
                />
              ) : (
                <SvgText key={i} x={item.x} y={item.y} fill={item.color} fontSize={18} fontWeight="bold">
                  {item.text}
                </SvgText>
              )
            )}

            {current ? (
              <Path
                d={current}
                stroke={color}
                strokeWidth={strokeWidth}
                strokeOpacity={tool === 'highlight' ? 0.38 : 1}
                strokeLinecap={tool === 'highlight' ? 'butt' : 'round'}
                strokeLinejoin="round"
                fill="none"
              />
            ) : null}
          </Svg>
        </View>
      </View>

      {/* Renkler, not alani ve arac cubugu klavye acilinca onun ustune biner —
          Android edge-to-edge modunda pencere kendiliginden kucultulmuyor.
          Panelin kendi opak zemini var: yukari bindiginde fotograf arkasindan
          gorunup araclari okunmaz hale getirmesin. */}
      <KeyboardStickyView>
        <View style={styles.bottomPanel}>
          {/* Kalem renkleri */}
          <View style={styles.swatchRow}>
            {PENS.map((c) => (
              <PressScale key={c} onPress={() => setColor(c)} scaleTo={0.85}>
                <View style={[styles.swatch, { backgroundColor: c }, color === c && styles.swatchActive]} />
              </PressScale>
            ))}
          </View>

          {/* Ders secimi */}
          <View style={styles.subjectSelectorWrap}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.subjectChips}
              keyboardShouldPersistTaps="handled"
            >
              {subjects.map((s) => {
                const active = s === selectedSubject;
                return (
                  <PressScale key={s} onPress={() => setSelectedSubject(s)} scaleTo={0.93}>
                    <View style={[styles.subjectChip, active && styles.subjectChipActive]}>
                      <Txt variant="tiny" color={active ? OnColor : Palette.text}>
                        {s}
                      </Txt>
                    </View>
                  </PressScale>
                );
              })}
            </ScrollView>
          </View>

          {/* Not alani */}
          <View style={styles.noteRow}>
            <Ionicons name="chatbubble-ellipses-outline" size={18} color={Palette.textFaint} />
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="Nerede takıldın? (opsiyonel not)"
              placeholderTextColor={Palette.textFaint}
              style={styles.noteInput}
            />
          </View>

          {/* Alt arac cubugu */}
          <View style={[styles.toolbar, { paddingBottom: insets.bottom + Space.sm }]}>
            <ToolButton icon="pencil" label="Kalem" active={tool === 'pen'} color={DetailAccent} onPress={() => setTool('pen')} />
            <ToolButton
              icon="color-fill"
              label="Vurgula"
              active={tool === 'highlight'}
              color={DetailAccent}
              onPress={() => setTool('highlight')}
            />
            <ToolButton icon="text" label="Metin" active={tool === 'text'} color={DetailAccent} onPress={() => setTool('text')} />
            <ToolButton icon="arrow-undo" label="Geri Al" active={false} color={Palette.textDim} onPress={undo} disabled={items.length === 0} />
            <ToolButton icon="trash" label="Temizle" active={false} color={Palette.pink} onPress={clear} disabled={items.length === 0} />
          </View>
        </View>
      </KeyboardStickyView>

      {/* Metin araci penceresi */}
      <Modal visible={textDraft !== null} transparent animationType="fade" onRequestClose={() => setTextDraft(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalAccent} />
            <Txt variant="section">Not ekle</Txt>
            <Txt variant="small" color={Palette.textDim}>
              Bu not fotoğrafın üstünde dokunduğun yerde görünecek.
            </Txt>
            <TextInput
              autoFocus
              value={textDraft?.value ?? ''}
              onChangeText={(v) => setTextDraft((d) => (d ? { ...d, value: v } : d))}
              placeholder="Örn: burada eksi mi artı mı?"
              placeholderTextColor={Palette.textFaint}
              style={styles.modalInput}
              onSubmitEditing={commitText}
              returnKeyType="done"
            />
            <View style={styles.modalActions}>
              <GhostButton label="Vazgeç" onPress={() => setTextDraft(null)} style={styles.flex} full />
              <NeonButton label="Ekle" color={Accent} onPress={commitText} style={styles.flex} full />
            </View>
          </View>
        </View>
      </Modal>

      <RewardChoiceModal
        visible={choiceModalOpen}
        icon="help-circle-outline"
        title="Sorunu Göndermeye Hazırsın"
        message={`Kısa bir video reklam izleyerek bu sorunu hemen gönderebilir (bugün kalan hakkın: ${freeAdRemaining}/${FREE_DAILY_AD_QUESTION_LIMIT}) ya da Koçum Pro'ya geçerek reklamsız ayda 60 soru sorabilirsin.`}
        adLabel={`Reklam İzle ve Gönder (${freeAdRemaining}/${FREE_DAILY_AD_QUESTION_LIMIT})`}
        proLabel="Koçum Pro'ya Geç (Reklamsız)"
        canWatchAd={freeAdRemaining > 0}
        adLoading={adLoading}
        adNotice={adNotice}
        onWatchAd={() => void handleWatchAdAndSend()}
        onUpgradePro={() => void handleUpgradeAndSend()}
        onCancel={() => {
          setChoiceModalOpen(false);
          setAdNotice(null);
        }}
      />

      <AppDialog
        visible={uploadError !== null}
        icon="cloud-offline-outline"
        title="Soru gönderilemedi"
        message={uploadError ? `${uploadError.message}\nHata kodu: ${uploadError.code}` : ''}
        confirmLabel="Tamam"
        onConfirm={() => setUploadError(null)}
      />

      <ProOfferHost />
    </View>
  );
}

function ToolButton({
  icon,
  label,
  active,
  color,
  disabled,
  onPress,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  active: boolean;
  color: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <PressScale onPress={onPress} disabled={disabled} scaleTo={0.9} style={styles.toolWrap}>
      <View style={[styles.tool, active && { backgroundColor: color + '22', borderColor: color }]}>
        <Ionicons name={icon} size={20} color={active ? color : Palette.textDim} />
      </View>
      <Txt variant="tiny" color={active ? color : Palette.textFaint}>
        {label}
      </Txt>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  root: {
    flex: 1,
    backgroundColor: Palette.bg,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Space.lg,
    paddingVertical: Space.sm,
  },
  saveButton: {
    height: 40,
    paddingHorizontal: Space.xl,
    borderRadius: pillRadius(40),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Accent,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  stage: {
    flex: 1,
    paddingHorizontal: Space.md,
  },
  canvas: {
    flex: 1,
    backgroundColor: Palette.surfaceHi,
    borderRadius: Radius.lg,
    overflow: 'hidden',
  },
  noPhoto: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Space.sm,
  },
  /**
   * Klavye acilinca bu panel fotografin uzerine biner; kendi opak zemini
   * olmazsa fotograf araclarin arkasindan gorunup hepsini okunmaz yapiyor.
   */
  bottomPanel: {
    backgroundColor: Palette.bg,
  },
  swatchRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Space.md,
    paddingVertical: Space.md,
  },
  swatch: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 3,
    borderColor: 'transparent',
  },
  swatchActive: {
    borderColor: Palette.text,
  },
  subjectSelectorWrap: {
    marginHorizontal: Space.lg,
    marginBottom: Space.sm,
  },
  subjectChips: {
    gap: Space.xs,
    paddingVertical: 2,
  },
  subjectChip: {
    paddingHorizontal: Space.md,
    paddingVertical: 6,
    borderRadius: pillRadius(28),
    backgroundColor: Palette.surfaceHi,
    borderWidth: Border.thin,
    borderColor: Palette.border,
  },
  subjectChipActive: {
    backgroundColor: Accent,
    borderColor: Accent,
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    marginHorizontal: Space.lg,
    marginBottom: Space.sm,
    paddingHorizontal: Space.lg,
    height: 46,
    borderRadius: Radius.md,
    borderWidth: Border.thick,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
  },
  noteInput: {
    flex: 1,
    color: Palette.text,
    fontFamily: Font.regular,
    fontSize: 14,
  },
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: Space.sm,
    paddingHorizontal: Space.md,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
  },
  toolWrap: {
    alignItems: 'center',
    gap: 4,
  },
  tool: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surfaceHi,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: Palette.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Space.xl,
  },
  modalCard: {
    width: '100%',
    gap: Space.md,
    padding: Space.xl,
    paddingTop: Space.xxl,
    borderRadius: Radius.lg,
    borderWidth: Border.thin,
    borderColor: Palette.borderStrong,
    backgroundColor: Palette.surface,
    overflow: 'hidden',
  },
  modalAccent: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 5,
    backgroundColor: DetailAccent,
  },
  modalInput: {
    height: 48,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.bg,
    paddingHorizontal: Space.lg,
    color: Palette.text,
    fontFamily: Font.regular,
    fontSize: 15,
  },
  modalActions: {
    flexDirection: 'row',
    gap: Space.md,
  },
});
