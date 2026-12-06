import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Linking, Platform, StyleSheet, Switch, View } from 'react-native';

import { AppDialog } from '@/components/app-dialog';
import { GhostButton, NeonButton, PressScale } from '@/components/button';
import { Screen, ScreenHeader } from '@/components/screen';
import { Card, IconBubble, SectionLabel, TextField, Txt } from '@/components/ui';
import { LOCALE_META, SUPPORTED_LOCALES, useI18n, type AppLocale } from '@/i18n';
import { LEGAL_CONTENT } from '@/i18n/legal-content';
import { changePassword, deleteAccount, getPreferences, patchMe, patchPreferences } from '@/lib/api';
import { ApiError } from '@/lib/api-client';
import { useShowExamCountdown } from '@/lib/countdown-settings';
import { useErrorDialog } from '@/lib/error-dialog';
import { getExamTrack, isExamYearStudent } from '@/lib/mock-exams';
import { useSession, useStudent } from '@/lib/session';
import { requestAppleRevocationCode } from '@/lib/social-auth';
import { useSubscription } from '@/lib/subscription';
import type { Preferences } from '@/lib/types';
import { EMAIL_RE } from '@/lib/validation';
import { Accent, DetailAccent, Palette, Space } from '@/theme/tokens';

const DEFAULT_PREFS: Preferences = {
  taskNotifs: true,
  streakNotifs: true,
  announcements: true,
  sound: true,
  haptics: true,
};

export default function Settings() {
  const student = useStudent();
  const router = useRouter();
  const { user, signOut, setUser, authProvider } = useSession();
  const { locale, dict, setLocale } = useI18n();
  const [langPickerOpen, setLangPickerOpen] = useState(false);

  const handleSelectLocale = useCallback(
    async (next: AppLocale) => {
      await setLocale(next);
      setLangPickerOpen(false);
      if (user?.role === 'student') {
        patchMe({ locale: next })
          .then((updated) => setUser(updated))
          .catch(() => {});
      }
    },
    [setLocale, user?.role, setUser]
  );
  const { showMessage, showError } = useErrorDialog();
  const { isPro, presentPaywall, restorePurchases, verifyIsPro } = useSubscription();

  const isLgs = getExamTrack(student.grade) === 'lgs';
  const { enabled: examCountdownEnabled, setEnabled: setExamCountdownEnabled } = useShowExamCountdown();

  const [prefs, setPrefs] = useState<Preferences>(DEFAULT_PREFS);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const handleManageOrUpgradeSubscription = useCallback(async () => {
    const activePro = isPro || (await verifyIsPro());
    if (activePro) {
      const manageUrl =
        Platform.OS === 'ios'
          ? 'https://apps.apple.com/account/subscriptions'
          : 'https://play.google.com/store/account/subscriptions?package=com.triworkster.kocumbenimmobileapp';
      Linking.openURL(manageUrl).catch(() => {});
      return;
    }
    void presentPaywall('settings');
  }, [isPro, verifyIsPro, presentPaywall]);

  const handleRestore = useCallback(async () => {
    if (restoring) return;
    setRestoring(true);
    try {
      const success = await restorePurchases();
      if (success) {
        showMessage(dict.errors.restoreSuccessTitle, dict.errors.restoreSuccessMsg);
      } else {
        showMessage(dict.errors.restoreNotFoundTitle, dict.errors.restoreNotFoundMsg);
      }
    } catch (err) {
      showError(err, { title: 'Geri yükleme başarısız', code: 'RESTORE_PURCHASES' });
    } finally {
      setRestoring(false);
    }
  }, [restoring, restorePurchases, showMessage, showError, dict]);

  useEffect(() => {
    if (!user) return;
    getPreferences()
      .then(setPrefs)
      .catch((err) => showError(err, { title: 'Tercihler yüklenemedi', code: 'PREFERENCES_LOAD' }));
  }, [user, showError]);

  const togglePref = useCallback(
    (key: keyof Preferences, value: boolean) => {
      setPrefs((p) => ({ ...p, [key]: value }));
      patchPreferences({ [key]: value }).catch((err) => {
        setPrefs((p) => ({ ...p, [key]: !value }));
        showError(err, { title: 'Tercih kaydedilemedi', code: 'PREFERENCE_SAVE' });
      });
    },
    [showError]
  );

  const [changingPassword, setChangingPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const submitPassword = useCallback(async () => {
    if (savingPassword) return;
    if (!currentPassword) {
      showMessage(dict.errors.missingInfoTitle, dict.errors.enterCurrentPass);
      return;
    }
    if (newPassword.length < 4) {
      showMessage(dict.errors.shortPasswordTitle, dict.errors.shortPasswordMsg);
      return;
    }
    setSavingPassword(true);
    try {
      await changePassword(currentPassword, newPassword);
      setChangingPassword(false);
      setCurrentPassword('');
      setNewPassword('');
      showMessage(dict.errors.passwordUpdatedTitle, dict.errors.passwordUpdatedMsg);
    } catch (err) {
      if (err instanceof ApiError && (err.code === 'INVALID_CREDENTIALS' || err.status === 401 || err.status === 403)) {
        showMessage(dict.errors.actionFailedTitle, dict.errors.wrongCurrentPassMsg);
      } else {
        showError(err, { title: 'Parola değiştirilemedi', code: 'PASSWORD_CHANGE' });
      }
    } finally {
      setSavingPassword(false);
    }
  }, [savingPassword, newPassword, currentPassword, showMessage, showError, dict]);

  const [editingParentEmail, setEditingParentEmail] = useState(false);
  const [parentEmailInput, setParentEmailInput] = useState(student.parentEmail ?? '');
  const [savingParentEmail, setSavingParentEmail] = useState(false);

  const submitParentEmail = useCallback(async () => {
    if (savingParentEmail) return;
    const email = parentEmailInput.trim();
    if (email && !EMAIL_RE.test(email)) {
      showMessage(dict.errors.invalidEmailTitle, dict.errors.invalidEmailMsg);
      return;
    }
    setSavingParentEmail(true);
    try {
      const updated = await patchMe({ parentEmail: email || null });
      setUser(updated);
      setEditingParentEmail(false);
    } catch (err) {
      showError(err, { title: 'Kaydedilemedi', code: 'PARENT_EMAIL_SAVE' });
    } finally {
      setSavingParentEmail(false);
    }
  }, [savingParentEmail, parentEmailInput, setUser, showMessage, showError, dict]);

  const confirmDelete = useCallback(() => {
    if (deleting) return;
    setDeleteDialogOpen(true);
  }, [deleting]);

  const deleteNow = useCallback(async () => {
    if (deleting) return;
    setDeleteDialogOpen(false);
    setDeleting(true);
    try {
      // Yalnizca Apple ile giris yapmis kullanicilar icin ek iptal yetki kodu al (Apple Guideline 5.1.1(v)).
      // Sunucuda zaten appleRefreshToken kayitliysa bu kod olmadan da iptal tamamlanir.
      const isAppleUser =
        Platform.OS === 'ios' &&
        (authProvider === 'apple' || student.email?.endsWith('@privaterelay.appleid.com'));
      const appleAuthCode = isAppleUser ? await requestAppleRevocationCode() : null;
      await deleteAccount(appleAuthCode);
    } catch (err) {
      setDeleting(false);
      showError(err, { title: 'Hesap silinemedi', code: 'ACCOUNT_DELETE' });
      return;
    }
    setDeleting(false);
    await signOut();
    router.replace('/login');
  }, [deleting, authProvider, student.email, signOut, router, showError]);

  return (
    <Screen>
      <ScreenHeader
        title={dict.settings.title}
        subtitle={dict.settings.subtitle}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/student'))}
      />

      {/* Hesap */}
      <View style={styles.section}>
        <SectionLabel>{dict.settings.accountSection}</SectionLabel>
        <Card style={styles.list}>
          <SettingRow icon="person-outline" label={dict.settings.usernameLabel} trailing={student.email ?? '—'} />
          <PressScale onPress={() => setEditingParentEmail((c) => !c)}>
            <SettingRow
              icon="people-outline"
              label={dict.settings.parentEmailLabel}
              trailing={editingParentEmail ? undefined : (student.parentEmail ?? dict.settings.addLabel)}
              chevron
            />
          </PressScale>

          {editingParentEmail ? (
            <View style={styles.passwordForm}>
              <TextField
                value={parentEmailInput}
                onChangeText={setParentEmailInput}
                placeholder="parent@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
              />
              <NeonButton
                label={savingParentEmail ? dict.common.saving : dict.common.save}
                color={Accent}
                disabled={savingParentEmail}
                onPress={submitParentEmail}
                full
              />
            </View>
          ) : null}

          <PressScale onPress={() => setChangingPassword((c) => !c)}>
            <SettingRow icon="lock-closed-outline" label={dict.settings.changePasswordLabel} chevron />
          </PressScale>

          {changingPassword ? (
            <View style={styles.passwordForm}>
              <TextField
                value={currentPassword}
                onChangeText={setCurrentPassword}
                placeholder={dict.settings.currentPasswordPlaceholder}
                secureTextEntry
              />
              <TextField
                value={newPassword}
                onChangeText={setNewPassword}
                placeholder={dict.settings.newPasswordPlaceholder}
                secureTextEntry
              />
              <NeonButton
                label={savingPassword ? dict.common.saving : dict.settings.updatePasswordBtn}
                color={Accent}
                disabled={savingPassword}
                onPress={submitPassword}
                full
              />
            </View>
          ) : null}
        </Card>
      </View>

      {/* Abonelik ve Plan */}
      <View style={styles.section}>
        <SectionLabel>{dict.settings.subscriptionSection}</SectionLabel>
        <Card style={styles.list}>
          <SettingRow
            icon={isPro ? 'sparkles' : 'ribbon-outline'}
            label={dict.settings.currentPlan}
            trailing={isPro ? dict.settings.proPlan : dict.settings.freePlan}
          />
          <PressScale onPress={handleManageOrUpgradeSubscription}>
            <SettingRow
              icon="diamond-outline"
              label={isPro ? dict.settings.manageSub : dict.settings.upgradeSub}
              trailing={isPro ? dict.settings.activeLabel : dict.settings.upgradeLabel}
              chevron
            />
          </PressScale>
          <PressScale onPress={handleRestore} disabled={restoring}>
            <SettingRow
              icon="refresh-outline"
              label={dict.settings.restorePurchases}
              trailing={restoring ? dict.settings.checking : undefined}
              chevron
            />
          </PressScale>
        </Card>
      </View>

      {/* Bildirim tercihleri */}
      <View style={styles.section}>
        <SectionLabel>{dict.settings.notificationsSection}</SectionLabel>
        <Card style={styles.list}>
          <SettingRow
            icon="clipboard-outline"
            label={dict.settings.taskNotifs}
            control={
              <SettingsSwitch
                value={prefs.taskNotifs}
                onValueChange={(v) => togglePref('taskNotifs', v)}
              />
            }
          />
          <SettingRow
            icon="flame-outline"
            label={dict.settings.streakNotifs}
            control={
              <SettingsSwitch
                value={prefs.streakNotifs}
                onValueChange={(v) => togglePref('streakNotifs', v)}
              />
            }
          />
          <SettingRow
            icon="megaphone-outline"
            label={dict.settings.announcements}
            control={
              <SettingsSwitch
                value={prefs.announcements}
                onValueChange={(v) => togglePref('announcements', v)}
              />
            }
          />
        </Card>
      </View>

      {/* Uygulama */}
      <View style={styles.section}>
        <SectionLabel>{dict.settings.appSection}</SectionLabel>
        <Card style={styles.list}>
          <SettingRow
            icon="volume-high-outline"
            label={dict.settings.sound}
            control={
              <SettingsSwitch value={prefs.sound} onValueChange={(v) => togglePref('sound', v)} />
            }
          />
          <SettingRow
            icon="phone-portrait-outline"
            label={dict.settings.haptics}
            control={
              <SettingsSwitch value={prefs.haptics} onValueChange={(v) => togglePref('haptics', v)} />
            }
          />
          <PressScale onPress={() => setLangPickerOpen((o) => !o)}>
            <SettingRow
              icon="language-outline"
              label={dict.settings.languageTitle}
              trailing={LOCALE_META[locale].nativeName}
              chevron
            />
          </PressScale>
          {langPickerOpen ? (
            <View style={{ paddingHorizontal: Space.md, paddingBottom: Space.md, gap: 6 }}>
              <Txt variant="tiny" color={Palette.textDim}>
                {dict.settings.languageSubtitle}
              </Txt>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {SUPPORTED_LOCALES.map((code) => {
                  const active = code === locale;
                  return (
                    <PressScale key={code} onPress={() => void handleSelectLocale(code)} scaleTo={0.96}>
                      <View
                        style={{
                          paddingHorizontal: 10,
                          paddingVertical: 6,
                          borderRadius: 14,
                          borderWidth: 1,
                          borderColor: active ? Accent : Palette.border,
                          backgroundColor: active ? Accent + '18' : Palette.surface,
                        }}
                      >
                        <Txt variant="tiny" color={active ? Accent : Palette.text}>
                          {LOCALE_META[code].nativeName}
                        </Txt>
                      </View>
                    </PressScale>
                  );
                })}
              </View>
            </View>
          ) : null}
          {isExamYearStudent(student?.grade) && (
            <SettingRow
              icon="timer-outline"
              label={isLgs ? 'LGS Sınav Sayacı' : 'YKS Sınav Sayacı'}
              control={
                <SettingsSwitch
                  value={examCountdownEnabled}
                  onValueChange={setExamCountdownEnabled}
                />
              }
            />
          )}
        </Card>
      </View>

      {/* Destek ve yasal */}
      <View style={styles.section}>
        <SectionLabel>{dict.settings.supportSection}</SectionLabel>
        <Card style={styles.list}>
          <PressScale onPress={() => router.push('/help')}>
            <SettingRow icon="help-circle-outline" label={dict.settings.help} chevron />
          </PressScale>
          <PressScale onPress={() => router.push('/privacy-policy')}>
            <SettingRow icon="shield-checkmark-outline" label={dict.settings.privacy} chevron />
          </PressScale>
          <PressScale onPress={() => router.push('/terms')}>
            <SettingRow icon="document-text-outline" label={dict.settings.terms} chevron />
          </PressScale>
          <PressScale onPress={() => router.push('/data-disclosure')}>
            <SettingRow icon="reader-outline" label={dict.settings.dataDisclosure} chevron />
          </PressScale>
          {__DEV__ ? (
            <PressScale onPress={() => router.push('/diagnostics')}>
              <SettingRow
                icon="bug-outline"
                label={(LEGAL_CONTENT[locale] ?? LEGAL_CONTENT.en).diagnostics.menuLabel}
                chevron
              />
            </PressScale>
          ) : null}
          <SettingRow icon="information-circle-outline" label={dict.settings.versionLabel} trailing="1.1.0" />
        </Card>
      </View>

      {/* Tehlikeli bolge */}
      <View style={styles.section}>
        <SectionLabel>{dict.settings.accountActionsSection}</SectionLabel>
        <GhostButton
          label={dict.settings.logout}
          icon="log-out-outline"
          color={Palette.text}
          full
          onPress={async () => {
            await signOut();
            router.replace('/login');
          }}
        />
        <GhostButton
          label={deleting ? dict.settings.deletingAccount : dict.settings.deleteAccount}
          icon="trash-outline"
          color={Palette.text}
          disabled={deleting}
          full
          onPress={confirmDelete}
        />
      </View>

      <AppDialog
        visible={deleteDialogOpen}
        icon="trash-outline"
        title={dict.settings.deleteConfirmTitle}
        message={dict.settings.deleteConfirmMsg}
        cancelLabel={dict.common.cancel}
        confirmLabel={dict.settings.deleteAccount}
        onCancel={() => setDeleteDialogOpen(false)}
        onConfirm={deleteNow}
      />
    </Screen>
  );
}

const SWITCH_TRACK = { false: Palette.border, true: Accent };

function SettingsSwitch({ value, onValueChange }: { value: boolean; onValueChange: (value: boolean) => void }) {
  return (
    <Switch
      value={value}
      onValueChange={onValueChange}
      trackColor={SWITCH_TRACK}
      thumbColor={Palette.surface}
      ios_backgroundColor={Palette.border}
    />
  );
}

function SettingRow({
  icon,
  label,
  trailing,
  chevron,
  control,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  trailing?: string;
  chevron?: boolean;
  control?: React.ReactNode;
}) {
  return (
    <View style={styles.row}>
      <IconBubble name={icon} color={DetailAccent} size={36} />
      <Txt variant="bodyStrong" style={styles.flex} numberOfLines={1}>
        {label}
      </Txt>
      {trailing ? (
        <Txt variant="small" color={Palette.textFaint} numberOfLines={1}>
          {trailing}
        </Txt>
      ) : null}
      {chevron ? <Ionicons name="chevron-forward" size={18} color={Palette.textFaint} /> : null}
      {control}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  section: {
    gap: Space.sm,
  },
  list: {
    padding: Space.sm,
    gap: 0,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    paddingVertical: Space.md,
    paddingHorizontal: Space.sm,
  },
  passwordForm: {
    gap: Space.md,
    padding: Space.md,
    paddingTop: 0,
  },
});
