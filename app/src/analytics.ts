// Google Analytics in the native app, through the Firebase SDK (@react-native-firebase).
// The Firebase JS SDK's analytics only runs in browsers; the web build is counted by the
// gtag script in public/index.html instead (analytics.web.ts is a no-op).
//
// Screens are logged by route pattern ("/grape/[id]", not every grape id), so reports
// group pages the way the app is built. No advertising ID is collected (app.json:
// withoutAdIdSupport), so iOS needs no tracking prompt.
import { getAnalytics, logScreenView } from '@react-native-firebase/analytics';
import { useSegments } from 'expo-router';
import { useEffect } from 'react';

/** The current route as a pattern, without groups: "/", "/note/[id]", "/map". */
function screenName(segments: readonly string[]): string {
  return '/' + segments.filter((s) => !s.startsWith('(')).join('/');
}

/** Logs a screen view each time the route changes. Call once, in the root layout. */
export function useScreenTracking(): void {
  const screen = screenName(useSegments());
  useEffect(() => {
    logScreenView(getAnalytics(), { screen_name: screen, screen_class: screen }).catch(() => {});
  }, [screen]);
}
