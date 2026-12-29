import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ErrorText } from '@/components/form';
import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { MinTap, Radius, Spacing } from '@/constants/theme';
import { useChoice } from '@/hooks/use-choice';
import { useTheme } from '@/hooks/use-theme';
import { groupReactions, react, REACTIONS, withMyReaction, type Reaction, type ReactionTarget } from '@/lib/reactions';
import { useSession } from '@/lib/session';

type ReactionsProps = ReactionTarget & { reactions: Reaction[]; nameOf: (userId: string) => string; onChanged: () => void; children?: ReactNode };

/** The emoji on something, and a button to add yours, next to any `children`. Tap one to join in, tap your own to take it back. */
export function Reactions({ kind, id, reactions, nameOf, onChanged, children }: ReactionsProps) {
  const { session } = useSession();
  const [picking, setPicking] = useState(false);

  const me = session?.user.id;
  const { value: mine, choose: save, error } = useChoice(reactions.find((reaction) => reaction.userId === me)?.emoji ?? null, onChanged);
  const used = groupReactions(withMyReaction(reactions, me, mine));

  function choose(emoji: string) {
    setPicking(false);
    const next = emoji === mine ? null : emoji;
    save(next, () => react({ kind, id }, next));
  }

  return (
    <View>
      <View style={styles.row}>
        {children}
        {used.map(({ emoji, users }) => (
          <EmojiButton
            key={emoji}
            text={`${emoji} ${users.length}`}
            label={`${emoji} from ${users.map(nameOf).join(', ')}`}
            selected={emoji === mine}
            onPress={() => choose(emoji)}
          />
        ))}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={picking ? 'Close reactions' : 'React'}
          aria-expanded={picking}
          onPress={() => setPicking(!picking)}
          style={({ pressed }) => [styles.add, !children && used.length === 0 && styles.first, pressed && styles.pressed]}>
          <Icon name={picking ? 'close' : 'add_reaction'} size={22} />
        </Pressable>
      </View>
      {picking ? (
        <View style={styles.row}>
          {REACTIONS.map((emoji) => (
            <EmojiButton key={emoji} text={emoji} label={`React with ${emoji}`} selected={emoji === mine} onPress={() => choose(emoji)} />
          ))}
        </View>
      ) : null}
      {picking && used.length > 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          {used.map(({ emoji, users }) => `${emoji} ${users.map(nameOf).join(', ')}`).join(' · ')}
        </ThemedText>
      ) : null}
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

type EmojiButtonProps = { text: string; label: string; selected: boolean; onPress: () => void };

function EmojiButton({ text, label, selected, onPress }: EmojiButtonProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-selected={selected}
      onPress={onPress}
      style={({ pressed }) => [styles.tap, pressed && styles.pressed]}>
      <View style={[styles.chip, selected ? { backgroundColor: theme.spot, borderColor: theme.spot } : { borderColor: theme.box }]}>
        <ThemedText type="smallBold" themeColor={selected ? 'onSpot' : 'text'}>
          {text}
        </ThemedText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Tight enough for all six on a small phone.
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: Spacing.one },
  // The chip looks slim, but there's room to tap around it.
  tap: { minHeight: MinTap, minWidth: MinTap, justifyContent: 'center' },
  chip: { minHeight: 34, borderWidth: 1, borderRadius: Radius.control, paddingHorizontal: Spacing.two, alignItems: 'center', justifyContent: 'center' },
  add: { width: MinTap, height: MinTap, marginRight: -Spacing.two, alignItems: 'center', justifyContent: 'center' },
  // On its own, the icon lines up with the words above it.
  first: { marginLeft: -11 },
  pressed: { opacity: 0.6 },
});
