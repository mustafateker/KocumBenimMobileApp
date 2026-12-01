import Constants from 'expo-constants';
import { type ReactNode } from 'react';
import PostHog, { PostHogProvider } from 'posthog-react-native';

const extra = Constants.expoConfig?.extra;
const projectToken = extra?.posthogProjectToken as string | undefined;
const host = extra?.posthogHost as string | undefined;

if (__DEV__ && !projectToken) {
  console.error(
    'POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once POSTHOG_PROJECT_TOKEN is configured',
  );
}

if (__DEV__ && !host) {
  console.error(
    'POSTHOG_HOST variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once POSTHOG_HOST is configured',
  );
}

export const posthog = projectToken && host
  ? new PostHog(projectToken, {
      host,
      captureAppLifecycleEvents: true,
      errorTracking: {
        autocapture: {
          uncaughtExceptions: true,
          unhandledRejections: true,
        },
      },
      logs: {
        serviceName: 'kocumbenim-mobile',
        environment: __DEV__ ? 'development' : 'production',
        serviceVersion: Constants.expoConfig?.version,
      },
    })
  : undefined;

if (__DEV__) {
  posthog?.debug();
}

/** Emits only purpose-written application logs through the PostHog SDK. */
export const posthogLogs = {
  info(message: string, attributes: Record<string, string | number | boolean> = {}) {
    posthog?.logger.info(message, attributes);
  },
};

export function PostHogRoot({ children }: { children: ReactNode }) {
  if (!posthog) {
    return <>{children}</>;
  }

  return <PostHogProvider client={posthog}>{children}</PostHogProvider>;
}
