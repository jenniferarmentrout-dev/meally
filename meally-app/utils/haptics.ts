import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

// Only fire on physical devices — simulators ignore haptics gracefully
// but this guard keeps the intent clear.
const supported = Platform.OS === 'ios' || Platform.OS === 'android';

export const haptic = {
  /** Subtle tap — toggles, stars, chip selection */
  light: () => {
    if (supported) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  },

  /** Firm tap — button presses, opens modals */
  medium: () => {
    if (supported) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  },

  /** ✅ Action completed successfully — generate, save, add to list */
  success: () => {
    if (supported) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  },

  /** ⚠️ Destructive confirmation — delete, clear all */
  warning: () => {
    if (supported) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  },

  /** ❌ Something went wrong */
  error: () => {
    if (supported) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
  },
};
