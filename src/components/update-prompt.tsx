import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';

import { useI18n } from '@/i18n';
import { logHandledError } from '@/lib/crash-reporter';
import { isUpdateAvailable } from '@/lib/play-update';

import { AppDialog } from './app-dialog';

const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.triworkster.kocumbenimmobileapp';
const APP_STORE_URL = 'https://apps.apple.com/app/kocum-benim/id6742512999';

/**
 * Play Store'da yeni surum yayinlandiysa "Guncelle" pop-up'ini gosterir.
 * Surum bilgisi Google Play'den gelir; yani pop-up ancak guncelleme gercekten
 * indirilebilir oldugunda cikar (inceleme bitmeden cikmaz).
 * Acilista ve uygulama arka plandan donunce kontrol eder; bir acilista en fazla bir kez gosterir.
 */
export function UpdatePrompt({ enabled }: { enabled: boolean }) {
  const { dict } = useI18n();
  const [visible, setVisible] = useState(false);
  const shown = useRef(false);

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;
    const check = () => {
      if (shown.current) return;
      isUpdateAvailable().then((available) => {
        if (!available || cancelled || shown.current) return;
        shown.current = true;
        setVisible(true);
      });
    };

    check();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => {
      cancelled = true;
      subscription.remove();
    };
  }, [enabled]);

  const update = useCallback(() => {
    setVisible(false);
    const storeUrl = Platform.OS === 'ios' ? APP_STORE_URL : PLAY_STORE_URL;
    Linking.openURL(storeUrl).catch((err) => logHandledError('UPDATE_OPEN_STORE', err));
  }, []);

  return (
    <AppDialog
      visible={visible}
      icon="cloud-download-outline"
      title={dict.misc.updateTitle}
      message={dict.misc.updateMsg}
      confirmLabel={dict.misc.updateBtn}
      cancelLabel={dict.misc.laterBtn}
      onConfirm={update}
      onCancel={() => setVisible(false)}
    />
  );
}
