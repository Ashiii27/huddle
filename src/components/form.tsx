import { useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import Animated from 'react-native-reanimated';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import type { IconName } from '@/constants/icons';
import { Fonts, MinTap, Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { useMotion } from '@/hooks/use-motion';
import { useSurface, useTheme } from '@/hooks/use-theme';

type TextFieldProps = TextInputProps & {
  label: string;
  /** Something to show before the label, such as a face. Puts the label and a short box on one line. */
  lead?: ReactNode;
  /** To move here from the field before it. */
  ref?: Ref<ComponentRef<typeof TextInput>>;
};

export function TextField({ label, lead, style, onFocus, onBlur, ...props }: TextFieldProps) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={lead ? styles.fieldRow : styles.field}>
      {lead}
      <ThemedText type="smallBold" style={lead ? styles.choiceText : undefined}>
        {label}
      </ThemedText>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={theme.textSecondary}
        selectionColor={theme.ink}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        style={[
          styles.input,
          // The box itself shows where you are, so the browser's own ring would be a second one.
          Platform.OS === 'web' && styles.noRing,
          { color: theme.text, backgroundColor: theme.white, borderColor: focused ? theme.ink : theme.box, borderWidth: focused ? 2 : 1, padding: focused ? 11 : 12 },
          lead ? styles.shortInput : null,
          style,
        ]}
        {...props}
      />
    </View>
  );
}

type ButtonProps = {
  title: string;
  onPress: () => void;
  /** `primary` is the one thing to do here, in the group's colour. Everything else is `secondary`. */
  variant?: 'primary' | 'secondary' | 'danger';
  icon?: IconName;
  /** Less space around the words, so two fit side by side on a small phone. */
  compact?: boolean;
  busy?: boolean;
  disabled?: boolean;
};

export function Button({ title, onPress, variant = 'primary', icon, compact, busy, disabled }: ButtonProps) {
  const theme = useTheme();
  const surface = useSurface();
  const motion = useMotion();
  const [pressed, setPressed] = useState(false);
  const inactive = disabled || busy;

  // On paper a quiet button is an outline. On the desk, where there's no paper to print on, it's a darker patch.
  const onDesk = surface === 'desk';
  const writing: ThemeColor = variant === 'primary' ? 'onSpot' : variant === 'danger' ? 'danger' : 'text';
  const look =
    variant === 'primary'
      ? { backgroundColor: theme.spot }
      : variant === 'secondary' && onDesk
        ? { backgroundColor: theme.deskDeep }
        : { borderWidth: 2, borderColor: theme[writing] };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      aria-disabled={!!inactive}
      aria-busy={!!busy}
      disabled={inactive}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={styles.pressable}>
      <Animated.View
        style={[
          styles.button,
          compact && styles.compact,
          look,
          { opacity: disabled && !busy ? 0.5 : 1, transform: [{ translateY: pressed ? 2 : 0 }], transitionProperty: 'transform', transitionDuration: motion.quick },
        ]}>
        {busy ? (
          <ActivityIndicator color={theme[writing]} />
        ) : (
          <>
            {icon ? <Icon name={icon} size={22} color={writing} /> : null}
            <ThemedText themeColor={writing} style={styles.buttonText}>
              {title}
            </ThemedText>
          </>
        )}
      </Animated.View>
    </Pressable>
  );
}

type IconButtonProps = { icon: IconName; label: string; onPress: () => void };

/** A lone icon to tap. `label` is what screen readers say, since there are no words to read. */
export function IconButton({ icon, label, onPress }: IconButtonProps) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
      <Icon name={icon} />
    </Pressable>
  );
}

type MarkProps = { role: 'radio' | 'checkbox'; selected: boolean; outline: ThemeColor };

/** The box or circle in front of a choice. Ticked, it fills with the group's colour. */
export function Mark({ role, selected, outline }: MarkProps) {
  const theme = useTheme();
  const { quick } = useMotion();
  return (
    <Animated.View
      style={[
        styles.mark,
        { borderColor: theme[outline], borderRadius: role === 'radio' ? 10 : Radius.paper, backgroundColor: selected ? theme.spot : 'transparent' },
        { transitionProperty: 'backgroundColor', transitionDuration: quick },
      ]}>
      {!selected ? null : role === 'checkbox' ? <Icon name="check" size={16} color="onSpot" /> : <View style={[styles.dot, { backgroundColor: theme.onSpot }]} />}
    </Animated.View>
  );
}

type ChoiceProps = {
  label: string;
  selected: boolean;
  role: 'radio' | 'checkbox';
  onPress: () => void;
  /** Leaves out the box or circle, for choices that are just an emoji or start something straight away. */
  plain?: boolean;
};

/** Something to pick: one of several (radio) or any number (checkbox). */
export function Choice({ label, selected, role, onPress, plain }: ChoiceProps) {
  const theme = useTheme();
  const surface = useSurface();
  const writing: ThemeColor = selected ? 'onSpot' : 'text';
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={label}
      aria-checked={selected}
      onPress={onPress}
      style={({ pressed }) => [
        styles.choice,
        plain && styles.plainChoice,
        selected ? { backgroundColor: theme.spot, borderColor: theme.spot } : surface === 'desk' ? { backgroundColor: theme.deskDeep, borderColor: theme.deskDeep } : { borderColor: theme.box },
        pressed && styles.pressed,
      ]}>
      {plain ? null : <Mark role={role} selected={selected} outline={selected ? 'onSpot' : 'box'} />}
      <ThemedText type="smallBold" themeColor={writing} style={styles.choiceText}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

/** What browsers and phones say when there's no connection. Nobody should have to read that. */
const OFFLINE = /failed to fetch|network request failed|networkerror|load failed/i;

export function ErrorText({ children }: { children?: string | null }) {
  if (!children) return null;
  return (
    <View style={styles.error}>
      <Icon name="error" size={20} color="danger" filled />
      <ThemedText type="smallBold" themeColor="danger" accessibilityRole="alert" style={styles.choiceText}>
        {OFFLINE.test(children) ? "Can't reach Huddle. Check your internet and try again." : children}
      </ThemedText>
    </View>
  );
}

/** A small action in bold words, for things that shouldn't compete with the main button. */
export function TextAction({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.textAction, pressed && styles.textPressed]}>
      <ThemedText type="smallBold">{title}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  textAction: { minHeight: MinTap, minWidth: MinTap, paddingRight: Spacing.two, alignSelf: 'flex-start', justifyContent: 'center' },
  textPressed: { opacity: 0.6 },
  field: { gap: Spacing.one },
  fieldRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two + Spacing.half },
  shortInput: { width: 116, marginLeft: 'auto', textAlign: 'right' },
  // No line height: Android cuts letters off in a box that also has one.
  input: { borderRadius: Radius.control, minHeight: 48, fontSize: 17, fontFamily: Fonts.regular },
  noRing: { outlineStyle: 'none' } as object,
  pressable: { borderRadius: Radius.control },
  button: {
    flexDirection: 'row',
    gap: Spacing.two,
    minHeight: 48,
    borderRadius: Radius.control,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compact: { paddingHorizontal: Spacing.two },
  buttonText: { fontFamily: Fonts.bold, textAlign: 'center', flexShrink: 1 },
  iconButton: { width: MinTap, height: MinTap, alignItems: 'center', justifyContent: 'center' },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: MinTap,
    minWidth: MinTap,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: Radius.control,
    paddingHorizontal: 12,
    paddingVertical: Spacing.one,
  },
  // Nothing but a few words, so three fit across a phone.
  plainChoice: { paddingHorizontal: 9 },
  choiceText: { flexShrink: 1 },
  mark: { width: 20, height: 20, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  pressed: { opacity: 0.6 },
  error: { flexDirection: 'row', gap: Spacing.two, alignItems: 'flex-start' },
});
