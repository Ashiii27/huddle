import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, ErrorText } from '@/components/form';
import { Card, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useGroupData } from '@/hooks/use-group-data';
import { formatInr } from '@/lib/money';
import { changeText, HISTORY_PAGE, loadMoneyHistory, type MoneyChange } from '@/lib/money-history';
import { useSession } from '@/lib/session';

/** Every change to the group's money: who did what, and when. Nobody can edit or clear it. */
export default function MoneyHistoryScreen() {
  const { session, group } = useSession();
  const [limit, setLimit] = useState(HISTORY_PAGE);
  const load = useCallback((groupId: string) => loadMoneyHistory(groupId, limit), [limit]);
  const { data, error, reload } = useGroupData(group?.id, load);

  const me = session?.user.id ?? '';
  const names = new Map(data?.people.map((person) => [person.userId, person.name]));
  const nameOf = (userId: string) => (userId === me ? 'You' : (names.get(userId) ?? 'Someone'));

  return (
    <Screen title="Money history" subtitle="Everything added, deleted, paid and undone.">
      <ErrorText>{error}</ErrorText>
      {error ? <Button title="Try again" variant="secondary" onPress={reload} /> : null}
      {!data && !error ? <ThemedText themeColor="textSecondary">Loading…</ThemedText> : null}
      {data ? (
        <Card>
          {data.changes.length === 0 ? (
            <ThemedText type="small" themeColor="textSecondary">
              No changes yet.
            </ThemedText>
          ) : null}
          {data.changes.map((change) => (
            <ChangeRow key={change.key} change={change} me={me} nameOf={nameOf} />
          ))}
        </Card>
      ) : null}
      {data?.more ? <Button title="Show older" variant="secondary" onPress={() => setLimit(limit + HISTORY_PAGE)} /> : null}
    </Screen>
  );
}

function ChangeRow({ change, me, nameOf }: { change: MoneyChange; me: string; nameOf: (userId: string) => string }) {
  const takenBack = change.kind === 'deleted' || change.kind === 'undid';
  const time = change.at.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  return (
    <View style={styles.row}>
      <View style={styles.grow}>
        <ThemedText>{changeText(change, me, nameOf)}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {time}
        </ThemedText>
      </View>
      <ThemedText themeColor={takenBack ? 'textSecondary' : 'text'} style={takenBack ? styles.takenBack : undefined}>
        {formatInr(change.amountPaise)}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 44, paddingVertical: Spacing.one },
  grow: { flex: 1 },
  takenBack: { textDecorationLine: 'line-through' },
});
