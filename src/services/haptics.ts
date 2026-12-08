import * as Haptics from 'expo-haptics';
import { loadPreferences } from '@/data/preferencesRepository';

export async function triggerHaptic(kind: 'success' | 'error' | 'confirm'): Promise<void> {
  try {
    if (!(await loadPreferences()).hapticsEnabled) return;
    const feedback = kind === 'success'
      ? Haptics.NotificationFeedbackType.Success
      : kind === 'error'
        ? Haptics.NotificationFeedbackType.Error
        : Haptics.NotificationFeedbackType.Warning;
    await Haptics.notificationAsync(feedback);
  } catch {
    // A device without a working haptics engine must not block a salon action.
  }
}
