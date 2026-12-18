import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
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
import { coachBrandName, getActiveLocale, getDict, useI18n } from '@/i18n';
import { ApiError } from '@/lib/api-client';
import { useErrorDialog } from '@/lib/error-dialog';
import { STUDENT_SELF_SIGNUP_ENABLED } from '@/lib/feature-flags';
import { getRunningApkSha1 } from '@/lib/play-update';
import { useSession } from '@/lib/session';
import { promptAppleSignIn, promptGoogleSignIn } from '@/lib/social-auth';
import { Border, OnboardingPalette, Palette, Radius, Space } from '@/theme/tokens';

/**
 * Giris: kullanici adi (veya e-posta) + parola. Hesabi kocu acar ve bilgileri paylasir;
 * kayit ekrani gecis doneminde `STUDENT_SELF_SIGNUP_ENABLED` ile acik tutulur.
 */
export default function Login() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { locale, dict } = useI18n();
  const brand = locale === 'tr' ? 'Koçum Benim' : coachBrandName(locale);
  const { signIn, signInWithGoogle, signInWithApple } = useSession();
  const { showMessage, showError } = useErrorDialog();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [socialLoading, setSocialLoading] = useState<'google' | 'apple' | null>(null);
  const [verifyEmail, setVerifyEmail] = useState<string | null>(null);

  const handleGoogleSignIn = useCallback(async () => {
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
        showMessage(e.loginFailedTitle, getActiveLocale() === 'tr' ? err.message : e.genericMessage);
      } else if (err?.code === '10' || err?.code === 'DEVELOPER_ERROR') {
        const e = getDict(getActiveLocale()).errors;
        const runningSha1 = await getRunningApkSha1();
        const shaNote = runningSha1 ? `\n\nSHA-1: ${runningSha1}` : '';
        showMessage(e.configTitle, `${e.genericMessage} (DEVELOPER_ERROR 10)${shaNote}`);
      } else if (err?.code === '7' || err?.code === 'NETWORK_ERROR') {
        const e = getDict(getActiveLocale()).errors;
        showMessage(e.networkTitle, e.networkMessage);
      } else {
        showError(err, { title: 'Google ile giriş yapılamadı', code: 'GOOGLE_LOGIN' });
      }
    } finally {
      setSocialLoading(null);
    }
  }, [submitting, socialLoading, signInWithGoogle, router, showMessage, showError]);

  const handleAppleSignIn = useCallback(async () => {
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
        showMessage(e.loginFailedTitle, getActiveLocale() === 'tr' ? err.message : e.genericMessage);
      } else {
        showError(err, { title: 'Apple ile giriş yapılamadı', code: 'APPLE_LOGIN' });
      }
    } finally {
      setSocialLoading(null);
    }
  }, [submitting, socialLoading, signInWithApple, router, showMessage, showError]);

  const submit = useCallback(async () => {
    if (submitting) return;
    if (!email.trim() || !password) {
      setHasError(true);
      const e = getDict(getActiveLocale()).errors;
      showMessage(e.missingInfoTitle, e.enterEmailPass);
      return;
    }

    setSubmitting(true);
    setHasError(false);
    try {
      await signIn(email, password, remember);
      router.replace('/');
    } catch (err) {
      setHasError(true);
      const e = getDict(getActiveLocale()).errors;
      if (err instanceof ApiError && err.code === 'EMAIL_NOT_VERIFIED') {
        setHasError(false);
        setVerifyEmail(email.trim().toLowerCase());
      } else if (err instanceof ApiError && err.code === 'FORBIDDEN_ROLE') {
        showMessage(e.loginFailedTitle, getActiveLocale() === 'tr' ? err.message : e.genericMessage);
      } else if (err instanceof ApiError && (err.code === 'INVALID_CREDENTIALS' || err.status === 401)) {
        showMessage(e.loginFailedTitle, e.wrongCredentialsMsg);
      } else {
        showError(err, { title: 'Giriş yapılamadı', code: 'LOGIN' });
      }
    } finally {
      setSubmitting(false);
    }
  }, [submitting, email, password, remember, signIn, router, showMessage, showError]);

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
          <Mascot width={150} mood="wink" />
          <Txt variant="hero" color={OnboardingPalette.text} center>
            {brand}
          </Txt>
          <Txt variant="small" color={OnboardingPalette.textDim} center>
            {dict.auth.loginTagline}
          </Txt>
        </View>

        <View style={styles.form}>
          <SocialAuthButtons
            mode="login"
            dividerPosition="bottom"
            loadingProvider={socialLoading}
            disabled={submitting || socialLoading != null}
            onApplePress={handleAppleSignIn}
            onGooglePress={handleGoogleSignIn}
          />

          <Field label={dict.auth.emailLabel}>
            <TextField
              value={email}
              onChangeText={(v) => {
                setEmail(v);
                setHasError(false);
              }}
              placeholder={dict.auth.emailPlaceholder}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              keyboardType="email-address"
              error={hasError}
              tone="onboarding"
            />
          </Field>

          <Field label={dict.auth.passwordLabel}>
            <TextField
              value={password}
              onChangeText={(v) => {
                setPassword(v);
                setHasError(false);
              }}
              placeholder={dict.auth.passwordPlaceholder}
              secureTextEntry
              autoComplete="password"
              error={hasError}
              tone="onboarding"
            />
          </Field>

          <PressScale onPress={() => setRemember((r) => !r)} style={styles.rememberRow}>
            <View style={[styles.checkbox, remember && styles.checkboxChecked]}>
              {remember ? <Ionicons name="checkmark" size={14} color={OnboardingPalette.surface} /> : null}
            </View>
            <Txt variant="small" color={OnboardingPalette.textDim}>
              {dict.auth.rememberMe}
            </Txt>
          </PressScale>

          <NeonButton
            label={submitting ? dict.auth.signingIn : dict.auth.signInBtn}
            icon="log-in"
            color={OnboardingPalette.accent}
            size="lg"
            full
            disabled={submitting}
            onPress={submit}
            style={styles.submit}
          />
        </View>

        {STUDENT_SELF_SIGNUP_ENABLED ? (
          <PressScale onPress={() => router.push('/signup')}>
            <Txt variant="small" color={OnboardingPalette.textDim} center>
              {dict.auth.noAccount}{' '}
              <Txt variant="smallStrong" color={OnboardingPalette.accent}>
                {dict.auth.signUpLink}
              </Txt>
            </Txt>
          </PressScale>
        ) : null}

        <View style={styles.legalFooter}>
          <Txt
            variant="tiny"
            color={OnboardingPalette.textFaint}
            onPress={() => router.push('/privacy-policy')}
          >
            {dict.settings.privacy}
          </Txt>
          <Txt variant="tiny" color={OnboardingPalette.textFaint}>
            {' · '}
          </Txt>
          <Txt
            variant="tiny"
            color={OnboardingPalette.textFaint}
            onPress={() => router.push('/terms')}
          >
            {dict.settings.terms}
          </Txt>
        </View>
      </KeyboardAwareScrollView>

      <EmailVerificationModal
        visible={Boolean(verifyEmail)}
        email={verifyEmail ?? ''}
        remember={remember}
        onClose={() => setVerifyEmail(null)}
        onVerified={() => {
          setVerifyEmail(null);
          router.replace('/');
        }}
        onSwitchToGoogle={handleGoogleSignIn}
      />
    </ScreenBackground>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.field}>
      <Txt variant="smallStrong" color={OnboardingPalette?.textDim ?? Palette.textDim}>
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
  field: {
    gap: 6,
  },
  submit: {
    marginTop: Space.sm,
  },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    alignSelf: 'flex-start',
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: Radius.sm,
    borderWidth: Border.thick,
    borderColor: OnboardingPalette.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: OnboardingPalette.accent,
    borderColor: OnboardingPalette.accent,
  },
  legalFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Space.sm,
  },
});
