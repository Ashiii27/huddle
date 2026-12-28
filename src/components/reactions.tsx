import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ErrorText } from '@/components/form';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useAction } from '@/hooks/use-action';
import { useTheme } from '@/hooks/use-theme';
import { groupReactions, react, REACTIONS, type Reaction, type ReactionTarget } from '@/lib/reactions';
import { useSession } from '@/lib/session';

type ReactionsProps = ReactionTarget & { reactions: Reaction[]; nameOf: (userId: string) => string; onChanged: () => void };

/** The emoji on something, and a button to add yours. Tap one to join in, tap your own to take it back. */
export function Reactions({ kind, id, reactions, nameOf, onChanged }: ReactionsProps) {
  const { session } = useSession();
  const { run, busy, error } = useAction(onChanged);
  const [picking, setPicking] = useState(false);

  const me = session?.user.id;
  const mine = reactions.find((reaction) => reaction.userId === me)?.emoji;
  const used = groupReactions(reactions);

  function choose(emoji: string) {
    setPicking(false);
    run(() => react({ kind, id }, emoji === mine ? null : emoji));
  }

  return (
    <View>
      <View style={styles.row}>
        {used.map(({ emoji, users }) => (
          <EmojiButton
            key={emoji}
            text={`${emoji} ${users.length}`}
            label={`${emoji} from ${users.map(nameOf).join(', ')}`}
            selected={emoji === mine}
            onPress={() => choose(emoji)}
            disabled={busy}
          />
        ))}
        <EmojiButton text={picking ? '×' : '☺ +'} label={picking ? 'Close reactions' : 'React'} selected={false} onPress={() => setPicking(!picking)} disabled={busy} />
      </View>
      {picking ? (
        <View style={styles.row}>
          {REACTIONS.map((emoji) => (
            <EmojiButton key={emoji} text={emoji} label={`React with ${emoji}`} selected={emoji === mine} onPress={() => choose(emoji)} disabled={busy} />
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

type EmojiButtonProps = { text: string; label: string; selected: boolean; onPress: () => void; disabled: boolean };

function EmojiButton({ text, label, selected, onPress, disabled }: EmojiButtonProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      onPress={onPress}
      disabled={disabled}
      hitSlop={Spacing.one}
      style={({ pressed }) => [
        styles.button,
        { borderColor: selected ? theme.accent : theme.backgroundSelected, opacity: pressed ? 0.7 : 1 },
      ]}>
      <ThemedText type="small">{text}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, paddingVertical: Spacing.one },
  button: { minHeight: 36, minWidth: 44, borderWidth: 1, borderRadius: 18, paddingHorizontal: Spacing.two, alignItems: 'center', justifyContent: 'center' },
});
