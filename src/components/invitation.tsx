import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { GroupBadge } from '@/components/group-identity';
import { Card } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { PaperPadding, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type InvitationProps = {
  emoji: string;
  color: string;
  name: string;
  /** A line under the name: the motto, or how many are in already. */
  line?: string;
  children?: ReactNode;
};

/** A group's own card, printed solid in its colour at the top. For an invite, and for previewing a new look. */
export function Invitation({ emoji, color, name, line, children }: InvitationProps) {
  const theme = useTheme();
  return (
    <Card>
      <View style={[styles.front, { backgroundColor: theme.spot }]}>
        {/* On paper, because the badge is the same colour as what's behind it. */}
        <View style={[styles.ring, { backgroundColor: theme.white }]}>
          <GroupBadge emoji={emoji} color={color} size={76} />
        </View>
        <ThemedText type="title" themeColor="onSpot" style={styles.centered}>
          {name}
        </ThemedText>
        {line ? (
          <ThemedText themeColor="onSpot" style={styles.centered}>
            {line}
          </ThemedText>
        ) : null}
      </View>
      {children}
    </Card>
  );
}

const styles = StyleSheet.create({
  // Right up to the edges of the paper.
  front: {
    alignItems: 'center',
    gap: Spacing.one,
    margin: -PaperPadding,
    marginBottom: Spacing.two,
    padding: PaperPadding,
    paddingVertical: Spacing.four,
    borderTopLeftRadius: Radius.paper,
    borderTopRightRadius: Radius.paper,
  },
  ring: { padding: 5, borderRadius: 50, marginBottom: Spacing.one },
  centered: { textAlign: 'center' },
});
