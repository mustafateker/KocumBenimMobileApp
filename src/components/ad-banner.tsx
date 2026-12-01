import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, View, type ViewStyle } from 'react-native';
import { BannerAd, BannerAdSize } from 'react-native-google-mobile-ads';

import { ensureAdsInitialized, getBannerAdUnitId } from '@/lib/ads';
import { useSubscription } from '@/lib/subscription';

export function AdBanner({ style }: { style?: ViewStyle }) {
  const { isPro } = useSubscription();
  const [adsReady, setAdsReady] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    if (isPro || Platform.OS === 'web') return;
    let cancelled = false;
    ensureAdsInitialized()
      .then(() => {
        if (!cancelled) setAdsReady(true);
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [isPro]);

  // Pro kullanicilarda, web platformunda, SDK henuz PG/under-age ayarlariyla hazir olmadan
  // veya yukleme basarisiz oldugunda yer kaplamadan gizlenir
  if (isPro || Platform.OS === 'web' || !adsReady || loadFailed) {
    return null;
  }

  const unitId = getBannerAdUnitId();
  if (!unitId) return null;

  return (
    <View style={[styles.container, style]}>
      <BannerAd
        unitId={unitId}
        size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
        requestOptions={{
          requestNonPersonalizedAdsOnly: true,
        }}
        onAdFailedToLoad={() => {
          setLoadFailed(true);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'transparent',
  },
});
