import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ErrorText } from '@/components/form';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { successHaptic } from '@/lib/haptics';

type NudgeButtonProps = { name: string; nudged: boolean; onNudge: () => Promise<void>; onDone: () => void };

/** A one-tap reminder. It stays off for a day after someone is nudged. */
export function NudgeButton({ name, nudged, onNudge, onDone }: NudgeButtonProps) {
  const theme = useTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inactive = nudged || busy;

  async function nudge() {
    setBusy(true);
    setError(null);
    try {
      await onNudge();
      successHaptic();
    } catch (nudgeError) {
      setError((nudgeError as { message?: string }).message ?? 'Could not nudge them.');
    }
    // Reload either way: a refusal usually means someone else got there first.
    onDone();
    setBusy(false);
  }

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={nudged ? `${name} was nudged today` : `Nudge ${name}`}
        accessibilityState={{ disabled: inactive, busy }}
        disabled={inactive}
        onPress={nudge}
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: theme.backgroundSelected, opacity: inactive ? 0.5 : pressed ? 0.7 : 1 },
        ]}>
        <ThemedText type="small">{nudged ? 'Nudged today' : 'Nudge'}</ThemedText>
      </Pressable>
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'flex-end', flexShrink: 1 },
  button: { minHeight: 44, justifyContent: 'center', borderRadius: Spacing.three, paddingHorizontal: Spacing.three },
});
