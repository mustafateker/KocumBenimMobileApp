import { Ionicons } from '@expo/vector-icons';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { useI18n } from '@/i18n';
import { Accent, Border, DetailAccent, Elevation, Palette, Radius, Space } from '@/theme/tokens';

import { GhostButton, NeonButton } from './button';
import { IconBubble, Txt } from './ui';

type RewardChoiceModalProps = {
  visible: boolean;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  title: string;
  message: string;
  proLabel?: string;
  adLabel: string;
  canWatchAd: boolean;
  adLoading?: boolean;
  adNotice?: string | null;
  onUpgradePro: () => void;
  onWatchAd: () => void;
  onCancel: () => void;
};

/**
 * Ucretsiz kullanicilar icin iki secenekli kilit acma penceresi:
 * 1) Kocum Pro'ya gec (sinirsiz / reklamsiz)
 * 2) Odullu video reklam izleyerek aninda devam et
 */
export function RewardChoiceModal({
  visible,
  icon,
  title,
  message,
  proLabel,
  adLabel,
  canWatchAd,
  adLoading = false,
  adNotice,
  onUpgradePro,
  onWatchAd,
  onCancel,
}: RewardChoiceModalProps) {
  const { dict } = useI18n();
  const resolvedProLabel = proLabel ?? dict.profile.upgradePro;
  const handleDismiss = () => {
    if (adLoading) return;
    onCancel();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={handleDismiss}
    >
      <Pressable style={styles.backdrop} onPress={handleDismiss} accessibilityRole="none">
        <Pressable
          style={styles.card}
          onPress={() => {}}
          accessibilityRole="alert"
          accessibilityViewIsModal
        >
          <View style={styles.accentLine} />
          <IconBubble name={icon} color={DetailAccent} size={58} />

          <View style={styles.copy}>
            <Txt variant="section" center>
              {title}
            </Txt>
            <Txt variant="body" color={Palette.textDim} center>
              {message}
            </Txt>
            {adNotice ? (
              <View style={styles.noticeBox}>
                <Txt variant="tiny" color={Palette.gold} center>
                  {adNotice}
                </Txt>
              </View>
            ) : null}
          </View>

          <View style={styles.actions}>
            {canWatchAd ? (
              <NeonButton
                label={adLoading ? dict.errors.loadingAd : adLabel}
                icon={adLoading ? 'hourglass-outline' : 'play-circle-outline'}
                color={DetailAccent}
                onPress={onWatchAd}
                disabled={adLoading}
                full
              />
            ) : null}
            <NeonButton
              label={resolvedProLabel}
              icon="sparkles"
              color={Accent}
              onPress={onUpgradePro}
              disabled={adLoading}
              full
            />
            <GhostButton
              label={dict.common.cancel}
              onPress={handleDismiss}
              disabled={adLoading}
              full
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Space.xl,
    backgroundColor: Palette.overlay,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    alignItems: 'center',
    gap: Space.lg,
    overflow: 'hidden',
    paddingHorizontal: Space.xl,
    paddingTop: Space.xxl,
    paddingBottom: Space.xl,
    borderRadius: Radius.xl,
    borderWidth: Border.thin,
    borderColor: Palette.borderStrong,
    backgroundColor: Palette.surface,
    ...Elevation.xl,
  },
  accentLine: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 5,
    backgroundColor: DetailAccent,
  },
  copy: {
    alignSelf: 'stretch',
    gap: Space.sm,
  },
  noticeBox: {
    marginTop: Space.xs,
    paddingHorizontal: Space.md,
    paddingVertical: Space.xs,
    borderRadius: Radius.md,
    backgroundColor: Palette.gold + '18',
    borderWidth: Border.thin,
    borderColor: Palette.gold + '44',
  },
  actions: {
    alignSelf: 'stretch',
    gap: Space.sm,
    marginTop: Space.xs,
  },
});
