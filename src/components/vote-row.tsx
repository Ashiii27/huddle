import { Pressable, StyleSheet, View } from 'react-native';

import { Faces } from '@/components/avatar';
import { Mark } from '@/components/form';
import { ThemedText } from '@/components/themed-text';
import { PaperPadding, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Person } from '@/lib/people';

/** More faces than this and the row runs out of room. The number still counts everyone. */
const FACES_SHOWN = 4;

type VoteRowProps = {
  label: string;
  note?: string;
  /** Everyone who picked it, me included if it's ticked. */
  voters: Person[];
  me: string;
  /** Writes the names out as well, where nothing else on the page says who's who. */
  named?: boolean;
  selected: boolean;
  /** What to call it if it's winning, such as "best so far". Marks the row as well. */
  leading?: string;
  /** `checkbox` for any number, `radio` for one. */
  role: 'checkbox' | 'radio';
  /** Left out once voting is over. */
  onPress?: () => void;
};

/** One option with its votes: what it is, who picked it, how many, and whether it's winning. */
export function VoteRow({ label, note, voters, me, named, selected, leading, role, onPress }: VoteRowProps) {
  const theme = useTheme();
  const names = voters.map((person) => (person.userId === me ? 'You' : person.name)).join(', ');
  const votes = voters.length === 0 ? 'nobody yet' : `${voters.length}: ${names}`;
  const below = [note, named ? names : null, leading].filter(Boolean).join(' · ');
  return (
    <Pressable
      accessibilityRole={onPress ? role : undefined}
      accessibilityLabel={[label, note, leading, votes].filter(Boolean).join(', ')}
      aria-checked={onPress ? selected : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => pressed && styles.pressed}>
      <View style={[styles.row, { borderBottomColor: theme.line }]}>
        {leading ? <View style={[styles.leading, { backgroundColor: theme.spot }]} /> : null}
        {onPress ? <Mark role={role} selected={selected} outline={selected ? 'text' : 'box'} /> : null}
        <View style={styles.words}>
          <ThemedText type="strong">{label}</ThemedText>
          {below ? <ThemedText type="small">{below}</ThemedText> : null}
        </View>
        <Faces people={voters.slice(0, FACES_SHOWN)} />
        <ThemedText type="figure" style={styles.count}>
          {voters.length}
        </ThemedText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two + Spacing.half, minHeight: 52, paddingVertical: Spacing.one, borderBottomWidth: 1 },
  // Out in the margin, where someone would mark it with a pen.
  leading: { position: 'absolute', left: -PaperPadding, top: 0, bottom: -1, width: 7 },
  words: { flex: 1 },
  count: { minWidth: 14, textAlign: 'right' },
  pressed: { opacity: 0.6 },
});
