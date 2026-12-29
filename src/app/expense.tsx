import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Comments } from '@/components/comments';
import { Button, ErrorText } from '@/components/form';
import { Loading } from '@/components/loading';
import { ReceiptCard } from '@/components/receipt-card';
import { Card, Rule, Screen, Tear } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { MinTap, Spacing } from '@/constants/theme';
import { useGroupData } from '@/hooks/use-group-data';
import { deleteExpense, loadExpense } from '@/lib/expenses';
import { formatInr } from '@/lib/money';
import { formatDay } from '@/lib/plan-times';
import { useSession } from '@/lib/session';

/** One expense: who shares it, its receipt, comments, and a delete button for people allowed to. */
export default function ExpenseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, group, role } = useSession();
  const load = useCallback((groupId: string) => loadExpense(groupId, id), [id]);
  const { data, error: loadError, reload } = useGroupData(group?.id, load);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const me = session?.user.id;
  const names = new Map(data?.people.map((person) => [person.userId, person.name]));
  const nameOf = (userId: string) => (userId === me ? 'You' : (names.get(userId) ?? 'Someone'));
  const expense = data?.expense;

  if (!expense) {
    return (
      <Screen title="Expense">
        <ErrorText>{loadError}</ErrorText>
        {loadError ? (
          <Button title="Try again" icon="refresh" variant="secondary" onPress={reload} />
        ) : data ? (
          <ThemedText themeColor="textSecondary">This expense was deleted.</ThemedText>
        ) : (
          <Loading />
        )}
      </Screen>
    );
  }

  async function remove() {
    if (!confirming) return setConfirming(true);
    setBusy(true);
    setError(null);
    try {
      await deleteExpense(id);
    } catch (deleteError) {
      setError((deleteError as { message?: string }).message ?? 'Could not delete the expense.');
      setBusy(false);
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/money');
  }

  return (
    <Screen title={expense.description} subtitle={`${nameOf(expense.paidBy)} paid · ${formatDay(new Date(expense.createdAt))}`}>
      <Card>
        <ThemedText type="amount" adjustsFontSizeToFit numberOfLines={1}>
          {formatInr(expense.amountPaise)}
        </ThemedText>
        <Tear />
        <ThemedText type="smallBold">Who shares it</ThemedText>
        <View>
          {expense.shares.map((share, index) => (
            <View key={share.userId}>
              {index > 0 ? <Rule /> : null}
              <View style={styles.row} accessible accessibilityLabel={`${nameOf(share.userId)}, ${formatInr(share.sharePaise)}`}>
                <Avatar person={data.people.find((person) => person.userId === share.userId)} size={28} />
                <ThemedText style={styles.grow}>{nameOf(share.userId)}</ThemedText>
                <ThemedText type="figure">{formatInr(share.sharePaise)}</ThemedText>
              </View>
            </View>
          ))}
        </View>
      </Card>
      <ReceiptCard
        expenseId={expense.id}
        receipt={data.receipt}
        canChange={role === 'owner' || expense.createdBy === me || expense.paidBy === me}
        onChanged={reload}
      />
      <Comments kind="expense" id={expense.id} people={data.people} nameOf={nameOf} />
      <ErrorText>{error}</ErrorText>
      {role === 'owner' || expense.createdBy === me ? (
        <Button title={confirming ? 'Tap again to delete' : 'Delete expense'} icon="delete" variant="danger" onPress={remove} busy={busy} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two + Spacing.half, minHeight: MinTap },
  grow: { flex: 1 },
});
