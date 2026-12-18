import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { NeonButton, PressScale } from '@/components/button';
import { Txt } from '@/components/ui';
import { useI18n, type AppLocale } from '@/i18n';
import { trackEvent } from '@/lib/analytics';
import { resendStudentEmailCode } from '@/lib/api';
import { ApiError } from '@/lib/api-client';
import { useSession } from '@/lib/session';
import { Border, Font, OnboardingPalette, Palette, Radius, Space } from '@/theme/tokens';

type VerifyCopy = {
  title: string;
  subtitle: string;
  senderHint: string;
  codePlaceholder: string;
  verifyBtn: string;
  verifying: string;
  resendBtn: string;
  resendCountdown: string;
  resentNotice: string;
  changeEmail: string;
  invalidCode: string;
  expiredCode: string;
  tooManyAttempts: string;
  genericError: string;
  googleShortcut: string;
};

const COPY: Record<AppLocale, VerifyCopy> = {
  tr: {
    title: 'E-Postanı Doğrula',
    subtitle: '{email} adresine 6 haneli doğrulama kodu gönderdik.',
    senderHint: 'infokocumbenim@gmail.com adresinden gelen e-postayı (gerekirse Spam klasörünü) kontrol et.',
    codePlaceholder: '6 haneli kod',
    verifyBtn: 'Doğrula ve Devam Et',
    verifying: 'Doğrulanıyor...',
    resendBtn: 'Kodu Tekrar Gönder',
    resendCountdown: 'Tekrar gönder ({sec} sn)',
    resentNotice: 'Yeni doğrulama kodu e-postana gönderildi.',
    changeEmail: 'Farklı e-posta kullan',
    invalidCode: 'Kod hatalı görünüyor. Lütfen 6 haneli kodu kontrol et.',
    expiredCode: 'Kodun süresi doldu. Yeni bir kod isteyebilirsin.',
    tooManyAttempts: 'Çok fazla deneme yapıldı. Lütfen biraz sonra yeni kod iste.',
    genericError: 'Doğrulama tamamlanamadı. Lütfen tekrar dene.',
    googleShortcut: 'Ya da Google ile tek tıkla devam et',
  },
  en: {
    title: 'Verify Your Email',
    subtitle: 'We sent a 6-digit verification code to {email}.',
    senderHint: 'Check your inbox (and Spam folder) for an email from infokocumbenim@gmail.com.',
    codePlaceholder: '6-digit code',
    verifyBtn: 'Verify & Continue',
    verifying: 'Verifying...',
    resendBtn: 'Resend Code',
    resendCountdown: 'Resend ({sec}s)',
    resentNotice: 'A new verification code has been sent.',
    changeEmail: 'Use a different email',
    invalidCode: 'That code does not match. Please double-check all 6 digits.',
    expiredCode: 'This code expired. Request a fresh one below.',
    tooManyAttempts: 'Too many attempts. Please request a new code shortly.',
    genericError: 'Could not verify right now. Please try again.',
    googleShortcut: 'Or continue in 1 tap with Google',
  },
  de: {
    title: 'E-Mail bestätigen',
    subtitle: 'Wir haben einen 6-stelligen Code an {email} gesendet.',
    senderHint: 'Prüfe dein Postfach (und den Spam-Ordner) nach infokocumbenim@gmail.com.',
    codePlaceholder: '6-stelliger Code',
    verifyBtn: 'Bestätigen & Weiter',
    verifying: 'Wird geprüft...',
    resendBtn: 'Code erneut senden',
    resendCountdown: 'Erneut senden ({sec}s)',
    resentNotice: 'Ein neuer Code wurde gesendet.',
    changeEmail: 'Andere E-Mail verwenden',
    invalidCode: 'Der Code ist falsch. Bitte überprüfe alle 6 Ziffern.',
    expiredCode: 'Der Code ist abgelaufen. Fordere einen neuen an.',
    tooManyAttempts: 'Zu viele Versuche. Bitte fordere später einen neuen Code an.',
    genericError: 'Bestätigung fehlgeschlagen. Bitte erneut versuchen.',
    googleShortcut: 'Oder mit Google fortfahren',
  },
  es: {
    title: 'Verifica tu correo',
    subtitle: 'Enviamos un código de 6 dígitos a {email}.',
    senderHint: 'Revisa tu bandeja de entrada (y Spam) de infokocumbenim@gmail.com.',
    codePlaceholder: 'Código de 6 dígitos',
    verifyBtn: 'Verificar y continuar',
    verifying: 'Verificando...',
    resendBtn: 'Reenviar código',
    resendCountdown: 'Reenviar ({sec}s)',
    resentNotice: 'Se envió un nuevo código a tu correo.',
    changeEmail: 'Usar otro correo',
    invalidCode: 'El código es incorrecto. Revisa los 6 dígitos.',
    expiredCode: 'El código expiró. Solicita uno nuevo.',
    tooManyAttempts: 'Demasiados intentos. Solicita un nuevo código más tarde.',
    genericError: 'No se pudo verificar. Inténtalo de nuevo.',
    googleShortcut: 'O continúa con Google en 1 toque',
  },
  fr: {
    title: 'Vérifiez votre e-mail',
    subtitle: 'Nous avons envoyé un code à 6 chiffres à {email}.',
    senderHint: 'Vérifiez votre boîte de réception (et vos spams) pour infokocumbenim@gmail.com.',
    codePlaceholder: 'Code à 6 chiffres',
    verifyBtn: 'Vérifier et continuer',
    verifying: 'Vérification...',
    resendBtn: 'Renvoyer le code',
    resendCountdown: 'Renvoyer ({sec}s)',
    resentNotice: 'Un nouveau code a été envoyé.',
    changeEmail: 'Utiliser un autre e-mail',
    invalidCode: 'Code incorrect. Vérifiez les 6 chiffres.',
    expiredCode: 'Ce code a expiré. Demandez-en un nouveau.',
    tooManyAttempts: 'Trop de tentatives. Demandez un nouveau code plus tard.',
    genericError: 'Vérification impossible. Veuillez réessayer.',
    googleShortcut: 'Ou continuer avec Google',
  },
  it: {
    title: 'Verifica la tua email',
    subtitle: 'Abbiamo inviato un codice a 6 cifre a {email}.',
    senderHint: 'Controlla la posta (e lo Spam) per infokocumbenim@gmail.com.',
    codePlaceholder: 'Codice a 6 cifre',
    verifyBtn: 'Verifica e continua',
    verifying: 'Verifica...',
    resendBtn: 'Invia di nuovo',
    resendCountdown: 'Invia di nuovo ({sec}s)',
    resentNotice: 'Un nuovo codice è stato inviato.',
    changeEmail: 'Usa un’altra email',
    invalidCode: 'Codice errato. Controlla le 6 cifre.',
    expiredCode: 'Codice scaduto. Richiedine uno nuovo.',
    tooManyAttempts: 'Troppi tentativi. Richiedi un nuovo codice tra poco.',
    genericError: 'Impossibile verificare. Riprova.',
    googleShortcut: 'Oppure continua con Google',
  },
  pt: {
    title: 'Verifique seu e-mail',
    subtitle: 'Enviamos um código de 6 dígitos para {email}.',
    senderHint: 'Verifique sua caixa de entrada (e Spam) de infokocumbenim@gmail.com.',
    codePlaceholder: 'Código de 6 dígitos',
    verifyBtn: 'Verificar e continuar',
    verifying: 'Verificando...',
    resendBtn: 'Reenviar código',
    resendCountdown: 'Reenviar ({sec}s)',
    resentNotice: 'Um novo código foi enviado.',
    changeEmail: 'Usar outro e-mail',
    invalidCode: 'Código incorreto. Confira os 6 dígitos.',
    expiredCode: 'Código expirado. Peça um novo código.',
    tooManyAttempts: 'Muitas tentativas. Solicite um novo código em breve.',
    genericError: 'Não foi possível verificar. Tente novamente.',
    googleShortcut: 'Ou continue com o Google',
  },
  pl: {
    title: 'Potwierdź swój e-mail',
    subtitle: 'Wysłaliśmy 6-cyfrowy kod na adres {email}.',
    senderHint: 'Sprawdź skrzynkę (oraz Spam) od infokocumbenim@gmail.com.',
    codePlaceholder: '6-cyfrowy kod',
    verifyBtn: 'Potwierdź i kontynuuj',
    verifying: 'Sprawdzanie...',
    resendBtn: 'Wyślij kod ponownie',
    resendCountdown: 'Wyślij ponownie ({sec}s)',
    resentNotice: 'Nowy kod został wysłany.',
    changeEmail: 'Użyj innego adresu e-mail',
    invalidCode: 'Nieprawidłowy kod. Sprawdź 6 cyfr.',
    expiredCode: 'Kod wygasł. Poproś o nowy.',
    tooManyAttempts: 'Zbyt wiele prób. Poproś o nowy kod później.',
    genericError: 'Nie udało się zweryfikować. Spróbuj ponownie.',
    googleShortcut: 'Lub kontynuuj przez Google',
  },
  cs: {
    title: 'Ověř svůj e-mail',
    subtitle: 'Poslali jsme 6místný kód na adresu {email}.',
    senderHint: 'Zkontroluj doručenou poštu (i Spam) od infokocumbenim@gmail.com.',
    codePlaceholder: '6místný kód',
    verifyBtn: 'Ověřit a pokračovat',
    verifying: 'Ověřuji...',
    resendBtn: 'Poslat kód znovu',
    resendCountdown: 'Poslat znovu ({sec}s)',
    resentNotice: 'Nový ověřovací kód byl odeslán.',
    changeEmail: 'Použít jiný e-mail',
    invalidCode: 'Kód nesouhlasí. Zkontroluj všech 6 číslic.',
    expiredCode: 'Kód vypršel. Požádej o nový.',
    tooManyAttempts: 'Příliš mnoho pokusů. Zkus to prosím za chvíli.',
    genericError: 'Ověření se nezdařilo. Zkus to znovu.',
    googleShortcut: 'Nebo pokračuj přes Google',
  },
  ru: {
    title: 'Подтвердите почту',
    subtitle: 'Мы отправили 6-значный код на {email}.',
    senderHint: 'Проверьте входящие (и папку «Спам») от infokocumbenim@gmail.com.',
    codePlaceholder: '6-значный код',
    verifyBtn: 'Подтвердить и войти',
    verifying: 'Проверка...',
    resendBtn: 'Отправить код снова',
    resendCountdown: 'Повторить ({sec}с)',
    resentNotice: 'Новый код отправлен на вашу почту.',
    changeEmail: 'Изменить почту',
    invalidCode: 'Неверный код. Проверьте 6 цифр.',
    expiredCode: 'Срок действия кода истёк. Запросите новый.',
    tooManyAttempts: 'Слишком много попыток. Попробуйте позже.',
    genericError: 'Не удалось подтвердить. Попробуйте снова.',
    googleShortcut: 'Или войдите через Google',
  },
  ja: {
    title: 'メール認証',
    subtitle: '{email} に6桁の認証コードを送信しました。',
    senderHint: 'infokocumbenim@gmail.com からのメール（迷惑メールフォルダ含む）を確認してください。',
    codePlaceholder: '6桁のコード',
    verifyBtn: '認証して続ける',
    verifying: '確認中...',
    resendBtn: 'コードを再送',
    resendCountdown: '再送まで ({sec}秒)',
    resentNotice: '新しい認証コードを送信しました。',
    changeEmail: '別のメールを使う',
    invalidCode: 'コードが一致しません。6桁をご確認ください。',
    expiredCode: 'コードの有効期限が切れました。再送してください。',
    tooManyAttempts: '試行回数が多すぎます。しばらくしてから再送してください。',
    genericError: '認証できませんでした。もう一度お試しください。',
    googleShortcut: 'またはGoogleで続ける',
  },
  ko: {
    title: '이메일 인증',
    subtitle: '{email}로 6자리 인증 코드를 보냈어요.',
    senderHint: 'infokocumbenim@gmail.com에서 온 메일(스팸함 포함)을 확인해 주세요.',
    codePlaceholder: '6자리 코드',
    verifyBtn: '인증하고 계속하기',
    verifying: '확인 중...',
    resendBtn: '코드 다시 보내기',
    resendCountdown: '다시 보내기 ({sec}초)',
    resentNotice: '새 인증 코드를 보냈습니다.',
    changeEmail: '다른 이메일 사용',
    invalidCode: '코드가 올바르지 않습니다. 6자리를 확인해 주세요.',
    expiredCode: '코드가 만료되었습니다. 새 코드를 요청해 주세요.',
    tooManyAttempts: '시도 횟수가 너무 많습니다. 잠시 후 다시 요청해 주세요.',
    genericError: '인증에 실패했습니다. 다시 시도해 주세요.',
    googleShortcut: '또는 Google로 계속하기',
  },
};

type Props = {
  visible: boolean;
  email: string;
  remember?: boolean;
  initialCooldownSec?: number;
  onClose: () => void;
  onVerified: () => void;
  onSwitchToGoogle?: () => void;
};

export function EmailVerificationModal({
  visible,
  email,
  remember = true,
  initialCooldownSec = 60,
  onClose,
  onVerified,
  onSwitchToGoogle,
}: Props) {
  const { locale } = useI18n();
  const copy = COPY[locale] ?? COPY.en;
  const { completeEmailVerification } = useSession();

  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(initialCooldownSec);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const [prevVisible, setPrevVisible] = useState(false);
  if (visible && !prevVisible) {
    setPrevVisible(true);
    setCode('');
    setErrorMsg(null);
    setInfoMsg(null);
    setCooldown(initialCooldownSec);
  } else if (!visible && prevVisible) {
    setPrevVisible(false);
  }

  useEffect(() => {
    if (!visible) return;
    trackEvent('email_verification_popup_shown', { locale });
  }, [visible, email, locale]);

  useEffect(() => {
    if (!visible || cooldown <= 0) return;
    const id = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [visible, cooldown]);

  const handleVerify = useCallback(async () => {
    const clean = code.replace(/\D/g, '').slice(0, 6);
    if (clean.length !== 6 || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      await completeEmailVerification(email, clean, remember);
      onVerified();
    } catch (err) {
      trackEvent('email_verification_failed', {
        code: err instanceof ApiError ? err.code : 'UNKNOWN',
      });
      if (err instanceof ApiError) {
        if (err.code === 'INVALID_CODE') setErrorMsg(locale === 'tr' ? err.message : copy.invalidCode);
        else if (err.code === 'CODE_EXPIRED') setErrorMsg(copy.expiredCode);
        else if (err.code === 'TOO_MANY_ATTEMPTS') setErrorMsg(copy.tooManyAttempts);
        else setErrorMsg(locale === 'tr' ? err.message : copy.genericError);
      } else {
        setErrorMsg(copy.genericError);
      }
    } finally {
      setSubmitting(false);
    }
  }, [code, submitting, completeEmailVerification, email, remember, onVerified, locale, copy]);

  const handleResend = useCallback(async () => {
    if (resending || cooldown > 0) return;
    setResending(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const res = await resendStudentEmailCode(email);
      setCooldown(res.cooldownSeconds || 60);
      setInfoMsg(copy.resentNotice);
      trackEvent('email_verification_resent', { locale });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'COOLDOWN_ACTIVE') {
        setErrorMsg(locale === 'tr' ? err.message : copy.tooManyAttempts);
      } else {
        setErrorMsg(locale === 'tr' && err instanceof ApiError ? err.message : copy.genericError);
      }
    } finally {
      setResending(false);
    }
  }, [resending, cooldown, email, copy, locale]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <View style={styles.card}>
          <Pressable onPress={onClose} hitSlop={10} style={styles.closeBtn} accessibilityRole="button">
            <Ionicons name="close" size={20} color={OnboardingPalette.textDim} />
          </Pressable>

          <View style={styles.iconWrap}>
            <Ionicons name="mail-open-outline" size={30} color={OnboardingPalette.accent} />
          </View>

          <Txt variant="section" color={OnboardingPalette.text} center>
            {copy.title}
          </Txt>

          <Txt variant="small" color={OnboardingPalette.textDim} center>
            {copy.subtitle.replace('{email}', email)}
          </Txt>

          <Txt variant="tiny" color={OnboardingPalette.textFaint} center style={styles.senderHint}>
            {copy.senderHint}
          </Txt>

          <TextInput
            value={code}
            onChangeText={(text) => {
              const digits = text.replace(/\D/g, '').slice(0, 6);
              setCode(digits);
              setErrorMsg(null);
            }}
            placeholder={copy.codePlaceholder}
            placeholderTextColor={OnboardingPalette.textFaint}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="one-time-code"
            maxLength={6}
            autoFocus
            style={[styles.otpInput, errorMsg ? styles.otpInputError : null]}
          />

          {errorMsg ? (
            <Txt variant="tiny" color={Palette.pink} center>
              {errorMsg}
            </Txt>
          ) : null}

          {infoMsg ? (
            <Txt variant="tiny" color={Palette.green} center>
              {infoMsg}
            </Txt>
          ) : null}

          <NeonButton
            label={submitting ? copy.verifying : copy.verifyBtn}
            icon="checkmark-circle"
            color={OnboardingPalette.accent}
            size="lg"
            full
            disabled={submitting || code.length !== 6}
            onPress={handleVerify}
          />

          <View style={styles.footerActions}>
            <PressScale onPress={handleResend} disabled={resending || cooldown > 0}>
              <View style={styles.resendRow}>
                {resending ? <ActivityIndicator size="small" color={OnboardingPalette.accent} /> : null}
                <Txt
                  variant="smallStrong"
                  color={cooldown > 0 ? OnboardingPalette.textFaint : OnboardingPalette.accent}
                >
                  {cooldown > 0 ? copy.resendCountdown.replace('{sec}', String(cooldown)) : copy.resendBtn}
                </Txt>
              </View>
            </PressScale>

            <PressScale onPress={onClose}>
              <Txt variant="tiny" color={OnboardingPalette.textDim}>
                {copy.changeEmail}
              </Txt>
            </PressScale>

            {onSwitchToGoogle ? (
              <PressScale
                onPress={() => {
                  onClose();
                  onSwitchToGoogle();
                }}
              >
                <Txt variant="tiny" color={OnboardingPalette.accent}>
                  {copy.googleShortcut}
                </Txt>
              </PressScale>
            ) : null}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(18, 16, 36, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Space.lg,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: OnboardingPalette.surface,
    borderRadius: Radius.lg,
    borderWidth: Border.thin,
    borderColor: OnboardingPalette.border,
    padding: Space.xl,
    gap: Space.md,
    alignItems: 'center',
  },
  closeBtn: {
    position: 'absolute',
    top: Space.md,
    right: Space.md,
    padding: 4,
  },
  iconWrap: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(244, 119, 50, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  senderHint: {
    lineHeight: 17,
  },
  otpInput: {
    width: '100%',
    height: 58,
    borderRadius: Radius.md,
    borderWidth: Border.thick,
    borderColor: OnboardingPalette.border,
    backgroundColor: OnboardingPalette.bg,
    textAlign: 'center',
    fontSize: 26,
    fontFamily: Font.bold,
    letterSpacing: 10,
    color: OnboardingPalette.text,
    marginVertical: 4,
  },
  otpInputError: {
    borderColor: Palette.pink,
  },
  footerActions: {
    width: '100%',
    alignItems: 'center',
    gap: Space.sm,
    marginTop: 4,
  },
  resendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
});
