import { Link, router, useIsFocused } from 'expo-router';
import { Fragment, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { BalanceTable } from '@/components/balance-table';
import { Button, ErrorText } from '@/components/form';
import { Icon } from '@/components/icon';
import { DayMark, Ledger } from '@/components/ledger';
import { Loading } from '@/components/loading';
import { RowLink } from '@/components/row-link';
import { Card, Columns, Screen, Section, Tear } from '@/components/screen';
import { MyBills, OtherPayments, PastPayments } from '@/components/settle-up';
import { ThemedText } from '@/components/themed-text';
import { useMoney } from '@/hooks/use-money';
import { useNudges } from '@/hooks/use-nudges';
import { billsFor, type JustPaid } from '@/lib/bills';
import { RECENT_EXPENSES, type Expense } from '@/lib/expenses';
import { formatInr, simplifyDebts } from '@/lib/money';
import { useSession } from '@/lib/session';

/** How many expenses to show before the rest wait behind a button. */
const EXPENSES_SHOWN = 8;

/** Shared Money: your bills first, then who else pays whom, where everyone stands, and what it was all for. */
export default function MoneyScreen() {
  const { session, group } = useSession();
  const { money, error, reload } = useMoney(group?.id);
  const { nudges, reload: reloadNudges } = useNudges(group?.id);
  const [justPaid, setJustPaid] = useState<JustPaid | null>(null);
  // A stamped bill is cleared away once you've looked at something else.
  const inView = useIsFocused();
  if (!inView && justPaid) setJustPaid(null);

  const me = session?.user.id ?? '';
  const names = new Map(money?.people.map((person) => [person.userId, person.name]));
  const nameOf = (userId: string) => (userId === me ? 'You' : (names.get(userId) ?? 'Someone'));
  const net = money?.balances.find((balance) => balance.userId === me)?.netPaise ?? 0;
  const bills = money ? billsFor(simplifyDebts(money.balances), money.settlements, me, justPaid) : null;
  const isNew = !!money && money.expenses.length === 0 && money.settlements.length === 0;

  // One bill says it all by itself. Several need adding up.
  let subtitle = group?.name;
  if (isNew) subtitle = 'Split bills without the awkward maths.';
  else if (money && net === 0) subtitle = "You're all settled up.";
  else if (bills && bills.mine.length > 1) subtitle = `${net < 0 ? 'You owe' : "You're owed"} ${formatInr(Math.abs(net))} in all.`;

  const history = (
    <Link href="/money-history" asChild>
      <Pressable accessibilityRole="link" accessibilityLabel="Money history">
        <View style={styles.history}>
          <Icon name="history" />
          <ThemedText type="smallBold">History</ThemedText>
        </View>
      </Pressable>
    </Link>
  );
  const nothingToPay = !!bills && bills.mine.length === 0 && !bills.settled;
  const addExpense = (
    <Button title="Add expense" icon="receipt_long" variant={nothingToPay ? 'primary' : 'secondary'} onPress={() => router.push('/add-expense')} />
  );

  return (
    <Screen title="Money" subtitle={subtitle} action={history} wide={!isNew}>
      <ErrorText>{error}</ErrorText>
      {error ? <Button title="Try again" icon="refresh" variant="secondary" onPress={reload} /> : null}
      {!money && !error ? <Loading /> : null}
      {isNew ? (
        <Card>
          <ThemedText type="headline" accessibilityRole="header">
            Nothing to split yet
          </ThemedText>
          <ThemedText>Add what someone paid, and Huddle works out who owes whom.</ThemedText>
          <Tear />
          {addExpense}
        </Card>
      ) : null}
      {money && bills && !isNew ? (
        <Columns>
          {[
            <Fragment key="yours">
              <MyBills
                bills={bills}
                money={money}
                nudges={nudges ?? []}
                me={me}
                nameOf={nameOf}
                onChanged={reload}
                onNudged={reloadNudges}
                onPaid={setJustPaid}
              />
              {addExpense}
              <OtherPayments payments={bills.others} people={money.people} nameOf={nameOf} />
            </Fragment>,
            <Fragment key="everyone">
              <BalanceTable balances={money.balances} me={me} nameOf={nameOf} />
              <Section title={money.expenses.length === RECENT_EXPENSES ? `Last ${RECENT_EXPENSES} expenses` : 'Expenses'}>
                {money.expenses.length === 0 ? (
                  <ThemedText themeColor="textSecondary">No expenses yet. Add the first one.</ThemedText>
                ) : (
                  <Ledger items={money.expenses} keyOf={(expense) => expense.id} show={EXPENSES_SHOWN} what="expenses">
                    {(expense) => <ExpenseRow expense={expense} nameOf={nameOf} />}
                  </Ledger>
                )}
              </Section>
              <PastPayments settlements={money.settlements} me={me} nameOf={nameOf} onChanged={reload} />
            </Fragment>,
          ]}
        </Columns>
      ) : null}
    </Screen>
  );
}

/** One expense. Tapping it opens who shares it and the comments. */
function ExpenseRow({ expense, nameOf }: { expense: Expense; nameOf: (userId: string) => string }) {
  const at = new Date(expense.createdAt);
  const payer = `${nameOf(expense.paidBy)} paid`;
  const amount = formatInr(expense.amountPaise);
  return (
    <RowLink
      href={{ pathname: '/expense', params: { id: expense.id } }}
      label={`${expense.description}, ${amount}, ${payer}, ${at.toLocaleDateString('en-IN', { day: 'numeric', month: 'long' })}`}
      lead={<DayMark at={at} />}
      end={<ThemedText type="figure">{amount}</ThemedText>}
      arrow={false}>
      <ThemedText numberOfLines={2}>{expense.description}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {payer}
      </ThemedText>
    </RowLink>
  );
}

const styles = StyleSheet.create({
  // An icon with its name under it, the same size as the Group button on Home.
  history: { alignItems: 'center', minWidth: 48 },
});
