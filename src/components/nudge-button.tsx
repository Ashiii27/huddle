import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ErrorText } from '@/components/form';
import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { MinTap, Radius } from '@/constants/theme';
import { useSurface, useTheme } from '@/hooks/use-theme';
import { successHaptic } from '@/lib/haptics';

type NudgeButtonProps = { name: string; nudged: boolean; onNudge: () => Promise<void>; onDone: () => void };

/** A one-tap reminder. It stays off for a day after someone is nudged. */
export function NudgeButton({ name, nudged, onNudge, onDone }: NudgeButtonProps) {
  const theme = useTheme();
  const onDesk = useSurface() === 'desk';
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
        aria-disabled={inactive}
        aria-busy={busy}
        disabled={inactive}
        onPress={nudge}
        style={({ pressed }) => [
          styles.button,
          // Once nudged it's a fact, not a button, so it stops looking like one but stays readable.
          nudged ? styles.done : onDesk ? { backgroundColor: theme.deskDeep, borderColor: theme.deskDeep } : { borderColor: theme.text },
          { opacity: busy ? 0.5 : pressed ? 0.6 : 1 },
        ]}>
        <Icon name={nudged ? 'check' : 'waving_hand'} size={18} color={nudged ? 'textSecondary' : 'text'} />
        <ThemedText type="smallBold" themeColor={nudged ? 'textSecondary' : 'text'}>
          {nudged ? 'Nudged today' : 'Nudge'}
        </ThemedText>
      </Pressable>
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'flex-end', flexShrink: 1 },
  button: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: MinTap, borderWidth: 2, borderRadius: Radius.control, paddingHorizontal: 12 },
  done: { borderColor: 'transparent', paddingHorizontal: 0 },
});
