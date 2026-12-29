import { router } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, View, type TextInput } from 'react-native';

import { Avatar, Faces } from '@/components/avatar';
import { Button, Choice, ErrorText, Mark, TextField } from '@/components/form';
import { Loading } from '@/components/loading';
import { Card, Rule, Screen, Tear } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Fonts, Spacing } from '@/constants/theme';
import { createExpense, equalShares, type Share } from '@/lib/expenses';
import { loadPeople, type Person } from '@/lib/people';
import { formatInr, MAX_EXPENSE_PAISE, parseRupees } from '@/lib/money';
import { useSession } from '@/lib/session';

/** More faces than this and they'd fill the slip. The words still say how many. */
const FACES_SHOWN = 5;

/** Add an expense: a bill you fill in. Usually just what and how much; who paid and the split open on request. */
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
  const amountBox = useRef<ComponentRef<typeof TextInput>>(null);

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
      <Card>
        <TextField
          label="Description"
          value={description}
          onChangeText={setDescription}
          placeholder="Dinner"
          maxLength={100}
          autoFocus
          // The keyboard's own button goes to the amount, and the keyboard stays up.
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => amountBox.current?.focus()}
        />
        <TextField ref={amountBox} label="Amount (₹)" value={amount} onChangeText={setAmount} placeholder="0" inputMode="decimal" style={styles.amount} />

        {people && !showDetails ? (
          <>
            <Tear />
            <Faces people={people.slice(0, FACES_SHOWN)} size={28} />
            <View>
              <ThemedText type="strong">Paid by you, split equally</ThemedText>
              {/* Its line is always there, so the button below doesn't move while you type. */}
              <ThemedText type="small">
                {total && !problem ? `${total % people.length === 0 ? '' : 'About '}${formatInr(Math.floor(total / people.length))} each for ${people.length} people` : `The same for all ${people.length} people`}
              </ThemedText>
            </View>
            <Button title="Change payer or split" variant="secondary" onPress={() => setShowDetails(true)} />
          </>
        ) : null}

        {people && showDetails ? (
          <>
            <Tear />
            <ThemedText type="heading" accessibilityRole="header">
              Paid by
            </ThemedText>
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
            <Tear />
            <ThemedText type="heading" accessibilityRole="header">
              Split
            </ThemedText>
            <View style={styles.wrap}>
              <Choice role="radio" label="Equally" selected={!custom} onPress={() => setCustom(false)} />
              <Choice role="radio" label="Custom amounts" selected={custom} onPress={() => setCustom(true)} />
            </View>
            {custom ? (
              people.map((person) => (
                <TextField
                  key={person.userId}
                  lead={<Avatar person={person} size={28} />}
                  label={`${nameOf(person)} (₹)`}
                  value={customAmounts[person.userId] ?? ''}
                  onChangeText={(text) => setCustomAmounts((current) => ({ ...current, [person.userId]: text }))}
                  placeholder="0"
                  inputMode="decimal"
                />
              ))
            ) : (
              <View>
                {people.map((person, index) => (
                  <View key={person.userId}>
                    {index > 0 ? <Rule /> : null}
                    <SharerRow
                      person={person}
                      name={nameOf(person)}
                      share={formatInr(shareOf.get(person.userId) ?? 0)}
                      included={!excluded.includes(person.userId)}
                      onPress={() =>
                        setExcluded((current) =>
                          current.includes(person.userId) ? current.filter((id) => id !== person.userId) : [...current, person.userId],
                        )
                      }
                    />
                  </View>
                ))}
              </View>
            )}
          </>
        ) : null}
      </Card>
      {!people && !error ? <Loading slips={1} /> : null}

      <ErrorText>{problem ?? error}</ErrorText>
      <Button title="Save expense" onPress={save} busy={busy} disabled={!complete} />
    </Screen>
  );
}

type SharerRowProps = { person: Person; name: string; share: string; included: boolean; onPress: () => void };

/** Someone who might share the expense, and what it costs them. The whole row can be tapped. */
function SharerRow({ person, name, share, included, onPress }: SharerRowProps) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={`${name}, ${share}`}
      aria-checked={included}
      onPress={onPress}
      style={({ pressed }) => [styles.person, pressed && styles.pressed]}>
      <Mark role="checkbox" selected={included} outline={included ? 'text' : 'box'} />
      <Avatar person={person} size={28} />
      <ThemedText type={included ? 'strong' : 'default'} style={styles.grow}>
        {name}
      </ThemedText>
      <ThemedText type="figure" themeColor={included ? 'text' : 'textSecondary'}>
        {share}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // The number that matters most here, so it's written the largest.
  amount: { fontFamily: Fonts.bold, fontSize: 32, minHeight: 64 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  person: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two + Spacing.half, minHeight: 52 },
  grow: { flex: 1 },
  pressed: { opacity: 0.6 },
});
