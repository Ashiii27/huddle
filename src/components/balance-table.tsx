import { StyleSheet, View } from 'react-native';

import { Rule, Section } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { MinTap, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatInr, type Balance } from '@/lib/money';

type BalanceTableProps = { balances: Balance[]; me: string; nameOf: (userId: string) => string };

/** Who's owed and who owes, in two columns like an account book, so it never depends on a colour or a minus sign. */
export function BalanceTable({ balances, me, nameOf }: BalanceTableProps) {
  const theme = useTheme();
  const open = balances.filter((balance) => balance.netPaise !== 0);
  // With only two people in it, your bill has already said all of this.
  if (open.length <= 2) return null;
  // You first, then whoever is owed the most, down to whoever owes the most.
  const rows = open.sort((a, b) => Number(b.userId === me) - Number(a.userId === me) || b.netPaise - a.netPaise);
  const cell = [styles.cell, { borderLeftColor: theme.deskDeep }];

  return (
    <Section title="Where everyone stands">
      <View>
        <View style={styles.row}>
          <ThemedText type="smallBold" style={styles.name}>
            Friend
          </ThemedText>
          <ThemedText type="smallBold" style={[cell, styles.beforeLine]}>
            Is owed
          </ThemedText>
          <ThemedText type="smallBold" style={cell}>
            Owes
          </ThemedText>
        </View>
        {rows.map(({ userId, netPaise }) => {
          const mine = userId === me;
          const amount = formatInr(Math.abs(netPaise));
          const verb = netPaise > 0 ? (mine ? 'are owed' : 'is owed') : mine ? 'owe' : 'owes';
          return (
            <View key={userId}>
              <Rule />
              <View style={[styles.row, styles.person]} accessible accessibilityLabel={`${nameOf(userId)} ${verb} ${amount}`}>
                <ThemedText type={mine ? 'strong' : 'default'} numberOfLines={1} style={styles.name}>
                  {nameOf(userId)}
                </ThemedText>
                <View style={[cell, styles.beforeLine]}>{netPaise > 0 ? <ThemedText type="figure">{amount}</ThemedText> : null}</View>
                <View style={cell}>{netPaise < 0 ? <ThemedText type="figure">{amount}</ThemedText> : null}</View>
              </View>
            </View>
          );
        })}
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'stretch' },
  person: { minHeight: MinTap },
  name: { flex: 1, alignSelf: 'center', paddingRight: Spacing.two },
  beforeLine: { paddingRight: Spacing.two },
  // Wide enough for ₹99,999.50, which is a lot of chai.
  cell: { width: 104, paddingLeft: Spacing.two, justifyContent: 'center', alignItems: 'flex-end', textAlign: 'right', borderLeftWidth: 1 },
});
