import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export const GROUP_EMOJIS = ['🫂', '🍕', '🎉', '🏏', '🎮', '🌴', '☕', '🎶'] as const;
export const GROUP_COLORS = ['#208AEF', '#F2994A', '#27AE60', '#EB5757', '#9B51E0', '#E0A800'] as const;

/** The group's emoji on a disc of its colour. */
export function GroupBadge({ emoji, color, size = 48 }: { emoji: string; color: string; size?: number }) {
  return (
    <View style={[styles.badge, { width: size, height: size, borderRadius: size / 2, backgroundColor: color }]} aria-hidden>
      <ThemedText allowFontScaling={false} style={{ fontSize: size * 0.5, lineHeight: size * 0.68 }}>
        {emoji}
      </ThemedText>
    </View>
  );
}

/** The way into the group's own page, in the corner of Home and Hangout. */
export function GroupButton({ group }: { group: { emoji: string; color: string } }) {
  return (
    <Link href="/group" asChild>
      <Pressable accessibilityRole="link" accessibilityLabel="Members, invites and settings">
        <View style={styles.button}>
          <GroupBadge emoji={group.emoji} color={group.color} />
          <ThemedText type="smallBold">Group</ThemedText>
        </View>
      </Pressable>
    </Link>
  );
}

export function EmojiPicker({ value, onChange }: { value: string; onChange: (emoji: string) => void }) {
  const theme = useTheme();
  return (
    <View style={[styles.row, styles.emojis]}>
      {GROUP_EMOJIS.map((emoji) => (
        <Pressable
          key={emoji}
          accessibilityRole="radio"
          aria-selected={value === emoji}
          accessibilityLabel={`Emoji ${emoji}`}
          onPress={() => onChange(emoji)}
          style={[styles.choice, value === emoji && { borderColor: theme.text }]}>
          <ThemedText style={styles.emoji}>{emoji}</ThemedText>
        </Pressable>
      ))}
    </View>
  );
}

export function ColorPicker({ value, onChange }: { value: string; onChange: (color: string) => void }) {
  const theme = useTheme();
  return (
    <View style={[styles.row, styles.colors]}>
      {GROUP_COLORS.map((color) => (
        <Pressable
          key={color}
          accessibilityRole="radio"
          aria-selected={value === color}
          accessibilityLabel={`Colour ${color}`}
          onPress={() => onChange(color)}
          style={[styles.choice, value === color && { borderColor: theme.text }]}>
          <View style={[styles.swatch, { backgroundColor: color }]} />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignItems: 'center', justifyContent: 'center' },
  button: { alignItems: 'center', minWidth: 48 },
  row: { flexDirection: 'row', flexWrap: 'wrap' },
  // Four and four, however wide the phone is.
  emojis: { columnGap: Spacing.four, rowGap: Spacing.one, maxWidth: 4 * 44 + 3 * Spacing.four },
  // All six on one line of the smallest phone. The circles are smaller than what you tap, so they still line up.
  colors: { marginHorizontal: -6 },
  choice: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  emoji: { fontSize: 22, lineHeight: 28 },
  swatch: { width: 28, height: 28, borderRadius: 14 },
});
