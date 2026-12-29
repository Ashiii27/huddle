import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/form';
import { Rule } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

type LedgerProps<T> = {
  items: T[];
  keyOf: (item: T) => string;
  children: (item: T) => ReactNode;
  /** How many to show before the rest wait behind a button. Shows everything if left out. */
  show?: number;
  /** What there are more of, such as "expenses". */
  what?: string;
};

/** Ruled rows, like a page in an account book. A long one is cut short, so what comes after it is still in reach. */
export function Ledger<T>({ items, keyOf, children, show = Infinity, what }: LedgerProps<T>) {
  const [all, setAll] = useState(false);
  // Hiding a single row behind a button would take as much room as showing it.
  const shown = all || items.length <= show + 1 ? items : items.slice(0, show);
  return (
    <View style={styles.ledger}>
      <View>
        {shown.map((item, index) => (
          <View key={keyOf(item)}>
            {index > 0 ? <Rule /> : null}
            <View style={styles.row}>{children(item)}</View>
          </View>
        ))}
      </View>
      {shown.length < items.length ? <Button title={`Show all ${items.length} ${what}`} variant="secondary" onPress={() => setAll(true)} /> : null}
    </View>
  );
}

/** The date in the margin of a row: the day, with the month under it. */
export function DayMark({ at }: { at: Date }) {
  return (
    <View style={styles.day}>
      <ThemedText type="figure">{at.getDate()}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {at.toLocaleDateString('en-IN', { month: 'short' })}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  ledger: { gap: Spacing.two },
  row: { paddingVertical: Spacing.one + Spacing.half },
  day: { width: 34 },
});
