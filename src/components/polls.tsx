import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Choice, ErrorText } from '@/components/form';
import { Card } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useAction } from '@/hooks/use-action';
import { useGroupData } from '@/hooks/use-group-data';
import { formatWhen } from '@/lib/plan-times';
import { deletePoll, isPollOpen, loadGroupPolls, myChoice, votePoll, winners, type Poll } from '@/lib/polls';
import { useSession } from '@/lib/session';

/** Home shows only polls waiting for your vote. Hangout shows them all, and lets you ask. */
export function Polls({ onlyWaiting = false }: { onlyWaiting?: boolean }) {
  const { session, group } = useSession();
  const { data, error, reload } = useGroupData(group?.id, loadGroupPolls);
  // A poll you've just voted on stays on Home until you leave, so you can see the result.
  const [votedHere, setVotedHere] = useState<string[]>([]);

  const me = session?.user.id ?? '';
  const names = new Map(data?.people.map((person) => [person.userId, person.name]));
  const nameOf = (userId: string) => (userId === me ? 'You' : (names.get(userId) ?? 'Someone'));
  const now = new Date();
  const polls = (data?.polls ?? []).filter(
    (poll) => !onlyWaiting || votedHere.includes(poll.id) || (isPollOpen(poll, now) && !myChoice(poll, me)),
  );

  return (
    <>
      {onlyWaiting ? null : <Button title="Ask the group something" variant="secondary" onPress={() => router.push('/new-poll')} />}
      <ErrorText>{error}</ErrorText>
      {polls.map((poll) => (
        <PollCard
          key={poll.id}
          poll={poll}
          nameOf={nameOf}
          onChanged={reload}
          onVoted={() => setVotedHere((current) => [...current, poll.id])}
        />
      ))}
    </>
  );
}

type PollCardProps = { poll: Poll; nameOf: (userId: string) => string; onChanged: () => void; onVoted: () => void };

/** One poll. Tap a choice to vote, tap it again to take the vote back. */
function PollCard({ poll, nameOf, onChanged, onVoted }: PollCardProps) {
  const { session, role } = useSession();
  const { run, busy, error } = useAction(onChanged);
  const [confirming, setConfirming] = useState(false);

  const me = session?.user.id ?? '';
  const open = isPollOpen(poll, new Date());
  const mine = myChoice(poll, me);
  const won = winners(poll);

  function vote(optionId: string) {
    onVoted();
    run(() => votePoll(poll.id, optionId === mine ? null : optionId));
  }

  function remove() {
    if (!confirming) return setConfirming(true);
    run(() => deletePoll(poll.id));
  }

  return (
    <Card title={poll.question}>
      <ThemedText type="small" themeColor="textSecondary">
        {nameOf(poll.createdBy)} asked · {open ? `closes ${formatWhen(poll.closesAt)}` : pollResult(won)}
      </ThemedText>
      {poll.options.map((option) => (
        <View key={option.id} style={styles.option}>
          {open ? (
            <Choice role="radio" label={option.label} selected={option.id === mine} onPress={() => vote(option.id)} />
          ) : (
            <ThemedText>{option.label}</ThemedText>
          )}
          <ThemedText type="small" themeColor="textSecondary" style={styles.voters}>
            {option.voters.length === 0 ? '' : `${option.voters.length}: ${option.voters.map(nameOf).join(', ')}`}
          </ThemedText>
        </View>
      ))}
      <ErrorText>{error}</ErrorText>
      {confirming || !open ? (
        role === 'owner' || poll.createdBy === me ? (
          <Button title={confirming ? 'Tap again to delete' : 'Delete poll'} variant="danger" onPress={remove} busy={busy} />
        ) : null
      ) : null}
    </Card>
  );
}

function pollResult(won: string[]): string {
  if (won.length === 0) return 'closed, nobody voted';
  return won.length === 1 ? `${won[0]} won` : `a tie between ${won.join(' and ')}`;
}

const styles = StyleSheet.create({
  option: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 44 },
  voters: { flex: 1 },
});
