import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, ErrorText } from '@/components/form';
import { Card, Screen } from '@/components/screen';
import { PaymentsCard, SettleUpCard } from '@/components/settle-up';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useMoney } from '@/hooks/use-money';
import { deleteExpense, RECENT_EXPENSES, type Expense } from '@/lib/expenses';
import { formatInr } from '@/lib/money';
import { useSession } from '@/lib/session';

/** Shared Money: balances, who should pay whom, expenses and past payments. */
export default function MoneyScreen() {
  const { session, group, role } = useSession();
  const { money, error, reload } = useMoney(group?.id);
  const [openId, setOpenId] = useState<string | null>(null);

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

          {me ? <SettleUpCard money={money} me={me} nameOf={nameOf} onChanged={reload} /> : null}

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
              <ExpenseRow
                key={expense.id}
                expense={expense}
                nameOf={nameOf}
                open={openId === expense.id}
                onToggle={() => setOpenId(openId === expense.id ? null : expense.id)}
                canDelete={role === 'owner' || expense.createdBy === me}
                onDeleted={reload}
              />
            ))}
          </Card>

          {me ? <PaymentsCard settlements={money.settlements} me={me} nameOf={nameOf} onChanged={reload} /> : null}
        </>
      ) : error ? (
        <Button title="Try again" variant="secondary" onPress={reload} />
      ) : (
        <ThemedText themeColor="textSecondary">Loading…</ThemedText>
      )}
    </Screen>
  );
}

type ExpenseRowProps = {
  expense: Expense;
  nameOf: (userId: string) => string;
  open: boolean;
  onToggle: () => void;
  canDelete: boolean;
  onDeleted: () => void;
};

/** One expense. Tapping it shows who shares it and, for people allowed to, a delete button. */
function ExpenseRow({ expense, nameOf, open, onToggle, canDelete, onDeleted }: ExpenseRowProps) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    if (!confirming) return setConfirming(true);
    setBusy(true);
    setError(null);
    try {
      await deleteExpense(expense.id);
      onDeleted();
    } catch (deleteError) {
      setError((deleteError as { message?: string }).message ?? 'Could not delete the expense.');
      setBusy(false);
    }
  }

  function toggle() {
    setConfirming(false);
    onToggle();
  }

  const date = new Date(expense.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  return (
    <View style={styles.expense}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={toggle}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        <View style={styles.grow}>
          <ThemedText>{expense.description}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {nameOf(expense.paidBy)} paid · {date}
          </ThemedText>
        </View>
        <ThemedText>{formatInr(expense.amountPaise)}</ThemedText>
      </Pressable>
      {open ? (
        <>
          {expense.shares.map((share) => (
            <View key={share.userId} style={styles.row}>
              <ThemedText type="small" themeColor="textSecondary" style={styles.grow}>
                {nameOf(share.userId)}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {formatInr(share.sharePaise)}
              </ThemedText>
            </View>
          ))}
          <ErrorText>{error}</ErrorText>
          {canDelete ? (
            <Button title={confirming ? 'Tap again to delete' : 'Delete expense'} variant="danger" onPress={remove} busy={busy} />
          ) : null}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  grow: { flex: 1 },
  expense: { gap: Spacing.two, paddingVertical: Spacing.one },
  pressed: { opacity: 0.7 },
});
