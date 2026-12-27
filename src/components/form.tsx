import { ActivityIndicator, Pressable, StyleSheet, TextInput, type TextInputProps } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function TextField({ label, style, ...props }: TextInputProps & { label: string }) {
  const theme = useTheme();
  return (
    <>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={theme.textSecondary}
        style={[styles.input, { color: theme.text, backgroundColor: theme.background, borderColor: theme.backgroundSelected }, style]}
        {...props}
      />
    </>
  );
}

type ButtonProps = {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  busy?: boolean;
  disabled?: boolean;
  /** Overrides the accent colour, for example with the group's colour. */
  color?: string;
};

export function Button({ title, onPress, variant = 'primary', busy, disabled, color }: ButtonProps) {
  const theme = useTheme();
  const inactive = disabled || busy;
  const background =
    variant === 'primary' ? (color ?? theme.accent) : variant === 'danger' ? 'transparent' : theme.backgroundSelected;
  const foreground = variant === 'primary' ? '#ffffff' : variant === 'danger' ? theme.danger : theme.text;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!busy }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: background, opacity: inactive ? 0.5 : pressed ? 0.8 : 1 },
        variant === 'danger' && { borderColor: theme.danger, borderWidth: 1 },
      ]}>
      {busy ? <ActivityIndicator color={foreground} /> : <ThemedText style={[styles.buttonText, { color: foreground }]}>{title}</ThemedText>}
    </Pressable>
  );
}

type ChoiceProps = { label: string; selected: boolean; role: 'radio' | 'checkbox'; onPress: () => void };

/** A pill that can be picked: one of several (radio) or any number (checkbox). */
export function Choice({ label, selected, role, onPress }: ChoiceProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.choice,
        { borderColor: selected ? theme.accent : theme.backgroundSelected, opacity: pressed ? 0.7 : 1 },
      ]}>
      <ThemedText type="small" themeColor={selected ? 'text' : 'textSecondary'}>
        {selected ? '✓ ' : ''}
        {label}
      </ThemedText>
    </Pressable>
  );
}

export function ErrorText({ children }: { children?: string | null }) {
  if (!children) return null;
  return (
    <ThemedText type="small" themeColor="danger" accessibilityRole="alert">
      {children}
    </ThemedText>
  );
}

const styles = StyleSheet.create({
  input: {
    borderWidth: 1,
    borderRadius: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + Spacing.one,
    fontSize: 16,
  },
  button: {
    minHeight: 48,
    borderRadius: Spacing.three,
    paddingHorizontal: Spacing.four,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { fontWeight: 600 },
  choice: {
    minHeight: 44,
    justifyContent: 'center',
    borderWidth: 2,
    borderRadius: Spacing.three,
    paddingHorizontal: Spacing.three,
  },
});
