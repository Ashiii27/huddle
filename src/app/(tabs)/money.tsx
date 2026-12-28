import { Link, router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, ErrorText } from '@/components/form';
import { Card, Screen } from '@/components/screen';
import { PaymentsCard, SettleUpCard } from '@/components/settle-up';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useMoney } from '@/hooks/use-money';
import { useNudges } from '@/hooks/use-nudges';
import { RECENT_EXPENSES, type Expense } from '@/lib/expenses';
import { formatInr } from '@/lib/money';
import { useSession } from '@/lib/session';

/** Shared Money: balances, who should pay whom, expenses and past payments. */
export default function MoneyScreen() {
  const { session, group } = useSession();
  const { money, error, reload } = useMoney(group?.id);
  const { nudges, reload: reloadNudges } = useNudges(group?.id);

  const me = session?.user.id;
  const names = new Map(money?.people.map((person) => [person.userId, person.name]));
  const nameOf = (userId: string) => (userId === me ? 'You' : (names.get(userId) ?? 'Someone'));
  const myNet = money?.balances.find((balance) => balance.userId === me)?.netPaise ?? 0;
  const others = (money?.balances ?? []).filter((balance) => balance.userId !== me && balance.netPaise !== 0);

  return (
    <Screen title="Money" subtitle="Split bills without the awkward maths.">
      <ErrorText>{error}</ErrorText>
      {money ? (
        <>
          <Card title="Your balance">
            <ThemedText type="subtitle">{formatInr(Math.abs(myNet))}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {myNet === 0 ? "You're all settled up." : myNet < 0 ? 'You owe this in total.' : "You're owed this in total."}
            </ThemedText>
          </Card>

          <Button title="Add expense" onPress={() => router.push('/add-expense')} color={group?.color} />

          {me ? (
            <SettleUpCard money={money} nudges={nudges ?? []} me={me} nameOf={nameOf} onChanged={reload} onNudged={reloadNudges} />
          ) : null}

          {others.length > 0 ? (
            <Card title="Everyone else">
              {others.map(({ userId, netPaise }) => (
                <View key={userId} style={styles.row}>
                  <ThemedText style={styles.grow}>{nameOf(userId)}</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {netPaise < 0 ? `owes ${formatInr(-netPaise)}` : `is owed ${formatInr(netPaise)}`}
                  </ThemedText>
                </View>
              ))}
            </Card>
          ) : null}

          <Card title={money.expenses.length === RECENT_EXPENSES ? `Last ${RECENT_EXPENSES} expenses` : 'Expenses'}>
            {money.expenses.length === 0 ? (
              <ThemedText type="small" themeColor="textSecondary">
                No expenses yet. Add the first one.
              </ThemedText>
            ) : null}
            {money.expenses.map((expense) => (
              <ExpenseRow key={expense.id} expense={expense} nameOf={nameOf} />
            ))}
          </Card>

          {me ? <PaymentsCard settlements={money.settlements} me={me} nameOf={nameOf} onChanged={reload} /> : null}
          <Button title="Money history" variant="secondary" onPress={() => router.push('/money-history')} />
        </>
      ) : error ? (
        <Button title="Try again" variant="secondary" onPress={reload} />
      ) : (
        <ThemedText themeColor="textSecondary">Loading…</ThemedText>
      )}
    </Screen>
  );
}

/** One expense. Tapping it opens who shares it and the comments. */
function ExpenseRow({ expense, nameOf }: { expense: Expense; nameOf: (userId: string) => string }) {
  const date = new Date(expense.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  return (
    <Link href={{ pathname: '/expense', params: { id: expense.id } }} asChild>
      <Pressable accessibilityRole="link" style={({ pressed }) => pressed && styles.pressed}>
        <View style={[styles.row, styles.expense]}>
          <View style={styles.grow}>
            <ThemedText>{expense.description}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {nameOf(expense.paidBy)} paid · {date}
            </ThemedText>
          </View>
          <ThemedText>{formatInr(expense.amountPaise)} ›</ThemedText>
        </View>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  grow: { flex: 1 },
  expense: { minHeight: 44, paddingVertical: Spacing.one },
  pressed: { opacity: 0.7 },
});
