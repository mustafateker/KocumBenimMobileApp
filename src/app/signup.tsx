import { Redirect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NeonButton, PressScale } from '@/components/button';
import { EmailVerificationModal } from '@/components/email-verification-modal';
import { Mascot } from '@/components/mascot';
import { ScreenBackground } from '@/components/screen';
import { SocialAuthButtons } from '@/components/social-auth-buttons';
import { TextField, Txt } from '@/components/ui';
import { getActiveLocale, getDict, useI18n } from '@/i18n';
import { ApiError } from '@/lib/api-client';
import { useErrorDialog } from '@/lib/error-dialog';
import { STUDENT_SELF_SIGNUP_ENABLED } from '@/lib/feature-flags';
import { getRunningApkSha1 } from '@/lib/play-update';
import { useSession } from '@/lib/session';
import { promptAppleSignIn, promptGoogleSignIn } from '@/lib/social-auth';
import { EMAIL_RE } from '@/lib/validation';
import { OnboardingPalette, Space } from '@/theme/tokens';

/** Kayit: e-posta + parola. Basarili olursa direkt "Ilk Kurulum" sihirbazina gecer. */
export default function SignUp() {
  // Kayit kapatildiginda eski derin baglantilar da girise donsun.
  if (!STUDENT_SELF_SIGNUP_ENABLED) return <Redirect href="/login" />;
  return <SignUpForm />;
}

function SignUpForm() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { dict } = useI18n();
  const { signUp, signInWithGoogle, signInWithApple } = useSession();
  const { showMessage, showError } = useErrorDialog();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [invalidField, setInvalidField] = useState<'email' | 'password' | 'confirm' | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [socialLoading, setSocialLoading] = useState<'google' | 'apple' | null>(null);
  const [verifyState, setVerifyState] = useState<{ email: string; cooldownSec: number } | null>(null);

  const handleGoogleSignUp = useCallback(async () => {
    if (submitting || socialLoading) return;
    setSocialLoading('google');
    try {
      const result = await promptGoogleSignIn();
      if (!result) return;
      await signInWithGoogle(result.idToken);
      router.replace('/');
    } catch (err: any) {
      if (err instanceof ApiError && err.code === 'FORBIDDEN_ROLE') {
        const e = getDict(getActiveLocale()).errors;
        showMessage(e.signupFailedTitle, getActiveLocale() === 'tr' ? err.message : e.genericMessage);
      } else if (err?.code === '10' || err?.code === 'DEVELOPER_ERROR') {
        const e = getDict(getActiveLocale()).errors;
        const runningSha1 = await getRunningApkSha1();
        const shaNote = runningSha1 ? `\n\nSHA-1: ${runningSha1}` : '';
        showMessage(e.configTitle, `${e.genericMessage} (DEVELOPER_ERROR 10)${shaNote}`);
      } else if (err?.code === '7' || err?.code === 'NETWORK_ERROR') {
        const e = getDict(getActiveLocale()).errors;
        showMessage(e.networkTitle, e.networkMessage);
      } else {
        showError(err, { title: 'Google ile kayıt olunamadı', code: 'GOOGLE_SIGNUP' });
      }
    } finally {
      setSocialLoading(null);
    }
  }, [submitting, socialLoading, signInWithGoogle, router, showMessage, showError]);

  const handleAppleSignUp = useCallback(async () => {
    if (submitting || socialLoading) return;
    setSocialLoading('apple');
    try {
      const result = await promptAppleSignIn();
      if (!result) return;
      await signInWithApple(result);
      router.replace('/');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'FORBIDDEN_ROLE') {
        const e = getDict(getActiveLocale()).errors;
        showMessage(e.signupFailedTitle, getActiveLocale() === 'tr' ? err.message : e.genericMessage);
      } else {
        showError(err, { title: 'Apple ile kayıt olunamadı', code: 'APPLE_SIGNUP' });
      }
    } finally {
      setSocialLoading(null);
    }
  }, [submitting, socialLoading, signInWithApple, router, showMessage, showError]);

  const submit = useCallback(async () => {
    if (submitting) return;

    const e = getDict(getActiveLocale()).errors;
    if (!EMAIL_RE.test(email.trim())) {
      setInvalidField('email');
      showMessage(e.invalidEmailTitle, e.invalidEmailMsg);
      return;
    }
    if (password.length < 4) {
      setInvalidField('password');
      showMessage(e.shortPasswordTitle, e.shortPasswordMsg);
      return;
    }
    if (password !== confirm) {
      setInvalidField('confirm');
      showMessage(e.passwordMismatchTitle, e.passwordMismatchMsg);
      return;
    }

    setSubmitting(true);
    setInvalidField(null);
    try {
      const result = await signUp(email, password);
      if (result.requiresEmailVerification) {
        setVerifyState({ email: result.email, cooldownSec: result.cooldownSeconds ?? 60 });
      } else {
        router.replace('/onboarding');
      }
    } catch (err) {
      if (err instanceof ApiError && err.code === 'CONFLICT') {
        setInvalidField('email');
        showMessage(e.signupFailedTitle, e.duplicateEmailMsg);
      } else if (err instanceof ApiError && err.code === 'DISPOSABLE_EMAIL') {
        setInvalidField('email');
        showMessage(e.invalidEmailTitle, getActiveLocale() === 'tr' ? err.message : e.invalidEmailMsg);
      } else {
        showError(err, { title: 'Kayıt olunamadı', code: 'SIGNUP' });
      }
    } finally {
      setSubmitting(false);
    }
  }, [submitting, email, password, confirm, signUp, router, showMessage, showError]);

  return (
    <ScreenBackground
      tint={OnboardingPalette.accentBright}
      backgroundColor={OnboardingPalette.bg}
      blobColor={OnboardingPalette.blob}
      pattern
    >
      {/* Android edge-to-edge modunda pencere klavye icin kucultulmuyor;
          odaklanan alani yukari kaydirma isini bu bilesen ustleniyor. */}
      <KeyboardAwareScrollView
        bottomOffset={Space.xl}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + Space.xxl, paddingBottom: insets.bottom + Space.xl, minHeight: '100%' },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.brand}>
          <Mascot width={144} mood="cheer" />
          <Txt variant="hero" color={OnboardingPalette.text} center>
            {dict.auth.createAccountTitle}
          </Txt>
          <Txt variant="small" color={OnboardingPalette.textDim} center>
            {dict.auth.createAccountSub}
          </Txt>
        </View>

        <View style={styles.form}>
          <SocialAuthButtons
            mode="signup"
            dividerPosition="bottom"
            loadingProvider={socialLoading}
            disabled={submitting || socialLoading != null}
            onApplePress={handleAppleSignUp}
            onGooglePress={handleGoogleSignUp}
          />

          <Field label={dict.auth.emailLabel}>
            <TextField
              value={email}
              onChangeText={(v) => {
                setEmail(v);
                setInvalidField(null);
              }}
              placeholder={dict.auth.emailPlaceholder}
              keyboardType="email-address"
              autoComplete="email"
              error={invalidField === 'email'}
              tone="onboarding"
            />
          </Field>

          <Field label={dict.auth.passwordLabel}>
            <TextField
              value={password}
              onChangeText={(v) => {
                setPassword(v);
                setInvalidField(null);
              }}
              placeholder={dict.auth.passwordMinHint}
              secureTextEntry
              autoComplete="password-new"
              error={invalidField === 'password' || invalidField === 'confirm'}
              tone="onboarding"
            />
          </Field>

          <Field label={dict.auth.passwordConfirmLabel}>
            <TextField
              value={confirm}
              onChangeText={(v) => {
                setConfirm(v);
                setInvalidField(null);
              }}
              placeholder={dict.auth.passwordConfirmPlaceholder}
              secureTextEntry
              autoComplete="password-new"
              error={invalidField === 'confirm'}
              tone="onboarding"
            />
          </Field>

          <NeonButton
            label={submitting ? dict.common.saving : dict.auth.signUpBtn}
            icon="arrow-forward"
            color={OnboardingPalette.accent}
            size="lg"
            full
            disabled={submitting}
            onPress={submit}
            style={styles.submit}
          />

          <View style={styles.legalNotice}>
            <Txt variant="tiny" color={OnboardingPalette.textFaint} center>
              {dict.auth.legalNotice}
            </Txt>
          </View>
        </View>

        <PressScale onPress={() => router.replace('/login')}>
          <Txt variant="small" color={OnboardingPalette.textDim} center>
            {dict.auth.haveAccount}{' '}
            <Txt variant="smallStrong" color={OnboardingPalette.accent}>
              {dict.auth.signInLink}
            </Txt>
          </Txt>
        </PressScale>
      </KeyboardAwareScrollView>

      <EmailVerificationModal
        visible={Boolean(verifyState)}
        email={verifyState?.email ?? ''}
        initialCooldownSec={verifyState?.cooldownSec ?? 60}
        onClose={() => setVerifyState(null)}
        onVerified={() => {
          setVerifyState(null);
          router.replace('/onboarding');
        }}
        onSwitchToGoogle={handleGoogleSignUp}
      />
    </ScreenBackground>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.field}>
      <Txt variant="smallStrong" color={OnboardingPalette.textDim}>
        {label}
      </Txt>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: Space.lg,
    gap: Space.xxl,
  },
  brand: {
    alignItems: 'center',
    gap: Space.sm,
  },
  form: {
    gap: Space.lg,
  },
  legalNotice: {
    paddingHorizontal: Space.sm,
    paddingTop: Space.xs,
  },
  field: {
    gap: 6,
  },
  submit: {
    marginTop: Space.sm,
  },
});
