import { Platform, StatusBar } from 'react-native';
import { useSafeAreaInsets, EdgeInsets } from 'react-native-safe-area-context';

export interface AppInsets extends EdgeInsets {
  statusBarHeight: number;
  headerPaddingTop: number;
  bottomBarPadding: number;
  safeBottom: number;
}

/**
 * useAppInsets provides safe screen insets across Android and iOS,
 * completely eliminating status bar overlap at the top and system navigation bar
 * (3-button or gesture pill) overlap at the bottom across the entire APK.
 */
export const useAppInsets = (): AppInsets => {
  const insets = useSafeAreaInsets();
  const statusBarHeight = Platform.OS === 'android' ? (StatusBar.currentHeight || 0) : 0;

  // On Android, camera cutouts, punch-holes, and status bars are 36dp - 48dp tall.
  // When insets.top or StatusBar.currentHeight return 0 or unmeasured values on edge-to-edge devices,
  // we enforce a guaranteed minimum of 44dp so screen titles/greetings are never clipped by the punch hole or clock.
  const top = Platform.OS === 'android'
    ? Math.max(insets.top, statusBarHeight, 44)
    : Math.max(insets.top, 20);

  // Safe bottom inset guaranteeing clearance over Android 3-button or gesture nav bar
  const safeBottom = Platform.OS === 'android' ? Math.max(insets.bottom, 16) : insets.bottom;

  // Header paddingTop provides clean breathing room for titles, greetings, back buttons, and search bars
  const headerPaddingTop = top + (Platform.OS === 'android' ? 10 : 6);

  // Bottom navigation bar padding to prevent overlap with Android system nav buttons/gesture pill
  const bottomBarPadding = Platform.OS === 'android'
    ? Math.max(insets.bottom, 14) + 6
    : Math.max(insets.bottom, 8);

  return {
    ...insets,
    top,
    bottom: insets.bottom,
    safeBottom,
    statusBarHeight,
    headerPaddingTop,
    bottomBarPadding,
  };
};
