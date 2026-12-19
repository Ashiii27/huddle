import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** A small success buzz on key actions (create, join). Does nothing on web. */
export function successHaptic(): void {
  if (Platform.OS === 'web') return;
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}
