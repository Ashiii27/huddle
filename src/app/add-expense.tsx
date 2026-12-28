import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Choice, ErrorText, TextField } from '@/components/form';
import { Card, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { createExpense, equalShares, type Share } from '@/lib/expenses';
import { loadPeople, type Person } from '@/lib/people';
import { formatInr, MAX_EXPENSE_PAISE, parseRupees } from '@/lib/money';
import { useSession } from '@/lib/session';

/** Add an expense. Usually just what and how much; who paid and the split open on request. */
export default function AddExpenseScreen() {
  const { session, group } = useSession();
  const me = session?.user.id;
  const groupId = group?.id;

  const [people, setPeople] = useState<Person[] | null>(null);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [paidBy, setPaidBy] = useState(me);
  const [showDetails, setShowDetails] = useState(false);
  const [custom, setCustom] = useState(false);
  const [excluded, setExcluded] = useState<string[]>([]);
  const [customAmounts, setCustomAmounts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!groupId) return;
    let active = true;
    loadPeople(groupId)
      .then((loaded) => active && setPeople(loaded.filter((person) => person.active)))
      .catch((loadError: { message?: string }) => active && setError(loadError.message ?? 'Could not load the group.'));
    return () => {
      active = false;
    };
  }, [groupId]);

  const total = parseRupees(amount);
  const nameOf = (person: Person) => (person.userId === me ? 'You' : person.name);

  let shares: Share[] = [];
  let problem: string | null = null;
  if (amount.trim() !== '' && total === null) problem = 'Enter the amount in rupees, like 1240 or 1240.50.';
  else if (total !== null && total > MAX_EXPENSE_PAISE) problem = `The most one expense can be is ${formatInr(MAX_EXPENSE_PAISE)}.`;
  else if (people && total) {
    if (custom) {
      const typed = people.map((person) => ({ userId: person.userId, text: (customAmounts[person.userId] ?? '').trim() }));
      const parsed = typed.map(({ userId, text }) => ({ userId, sharePaise: text === '' ? 0 : parseRupees(text) }));
      if (parsed.some((share) => share.sharePaise === null)) {
        problem = 'Enter each share in rupees, like 300 or 300.50.';
      } else {
        shares = parsed.flatMap(({ userId, sharePaise }) => (sharePaise ? [{ userId, sharePaise }] : []));
        const left = total - shares.reduce((sum, share) => sum + share.sharePaise, 0);
        if (left !== 0) problem = left > 0 ? `${formatInr(left)} still to share out.` : `The shares are ${formatInr(-left)} too much.`;
      }
    } else {
      shares = equalShares(total, people.map((person) => person.userId).filter((id) => !excluded.includes(id)));
      if (shares.length === 0) problem = 'Pick at least one person to share it.';
    }
  }
  const shareOf = new Map(shares.map((share) => [share.userId, share.sharePaise]));
  const complete = !!groupId && !!paidBy && description.trim() !== '' && !problem && shares.length > 0;

  async function save() {
    if (!complete || !total) return;
    setBusy(true);
    setError(null);
    try {
      await createExpense({ groupId, description: description.trim(), amountPaise: total, paidBy, shares });
    } catch (saveError) {
      setError((saveError as { message?: string }).message ?? 'Could not save the expense.');
      setBusy(false);
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/money');
  }

  return (
    <Screen title="What did you spend on?">
      <Card title="Expense">
        <TextField label="Description" value={description} onChangeText={setDescription} placeholder="Dinner" maxLength={100} autoFocus />
        <TextField label="Amount (₹)" value={amount} onChangeText={setAmount} placeholder="1240.50" inputMode="decimal" />
      </Card>

      {people && !showDetails ? (
        <Card title={`Paid by you, split equally between ${people.length}`}>
          {total && !problem ? (
            <ThemedText type="small" themeColor="textSecondary">
              {total % people.length === 0 ? '' : 'About '}
              {formatInr(Math.floor(total / people.length))} each
            </ThemedText>
          ) : null}
          <Button title="Change payer or split" variant="secondary" onPress={() => setShowDetails(true)} />
        </Card>
      ) : null}
      {people && showDetails ? (
        <>
          <Card title="Paid by">
            <View style={styles.wrap}>
              {people.map((person) => (
                <Choice
                  key={person.userId}
                  role="radio"
                  label={nameOf(person)}
                  selected={paidBy === person.userId}
                  onPress={() => setPaidBy(person.userId)}
                />
              ))}
            </View>
          </Card>

          <Card title="Split">
            <View style={styles.wrap}>
              <Choice role="radio" label="Equally" selected={!custom} onPress={() => setCustom(false)} />
              <Choice role="radio" label="Custom amounts" selected={custom} onPress={() => setCustom(true)} />
            </View>
            {people.map((person) =>
              custom ? (
                <TextField
                  key={person.userId}
                  label={`${nameOf(person)} (₹)`}
                  value={customAmounts[person.userId] ?? ''}
                  onChangeText={(text) => setCustomAmounts((current) => ({ ...current, [person.userId]: text }))}
                  placeholder="0"
                  inputMode="decimal"
                />
              ) : (
                <View key={person.userId} style={styles.row}>
                  <Choice
                    role="checkbox"
                    label={nameOf(person)}
                    selected={!excluded.includes(person.userId)}
                    onPress={() =>
                      setExcluded((current) =>
                        current.includes(person.userId)
                          ? current.filter((id) => id !== person.userId)
                          : [...current, person.userId],
                      )
                    }
                  />
                  <ThemedText type="small" themeColor="textSecondary">
                    {formatInr(shareOf.get(person.userId) ?? 0)}
                  </ThemedText>
                </View>
              ),
            )}
          </Card>
        </>
      ) : null}
      {!people && !error ? <ThemedText themeColor="textSecondary">Loading…</ThemedText> : null}

      <ErrorText>{problem ?? error}</ErrorText>
      <Button title="Save expense" onPress={save} busy={busy} disabled={!complete} color={group?.color} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
