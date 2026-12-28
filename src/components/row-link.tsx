import { Link, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { MinTap, Spacing } from '@/constants/theme';

type RowLinkProps = {
  href: Href;
  /** What a screen reader says for the whole row. */
  label: string;
  /** A face, a badge or an icon. */
  lead?: ReactNode;
  children: ReactNode;
  /** Something at the end, such as an amount. */
  end?: ReactNode;
  /** The arrow that says "there's more". Left out of long quiet lists, where it would only be noise. */
  arrow?: boolean;
};

/** One row that opens another screen. */
export function RowLink({ href, label, lead, children, end, arrow = true }: RowLinkProps) {
  return (
    <Link href={href} asChild>
      <Pressable accessibilityRole="link" accessibilityLabel={label}>
        {/* Link drops its child's style function, so the layout sits inside it. */}
        <View style={styles.row}>
          {lead}
          <View style={styles.words}>{children}</View>
          {end}
          {arrow ? <Icon name="chevron_right" color="textSecondary" /> : null}
        </View>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two + Spacing.half, minHeight: MinTap },
  words: { flex: 1 },
});
