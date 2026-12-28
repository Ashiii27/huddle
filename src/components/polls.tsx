import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, ErrorText } from '@/components/form';
import { Card, Tear } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { VoteRow } from '@/components/vote-row';
import { useAction } from '@/hooks/use-action';
import { useGroupData } from '@/hooks/use-group-data';
import type { Person } from '@/lib/people';
import { formatWhen } from '@/lib/plan-times';
import { deletePoll, isPollOpen, loadGroupPolls, myChoice, votePoll, winners, type Poll } from '@/lib/polls';
import { useSession } from '@/lib/session';

/** Every poll, and a way to ask one. Home puts the ones waiting for you in its pile. */
export function Polls() {
  const { group } = useSession();
  const { data, error, reload } = useGroupData(group?.id, loadGroupPolls);

  return (
    <>
      <Button title="Ask the group something" icon="how_to_vote" variant="secondary" onPress={() => router.push('/new-poll')} />
      <ErrorText>{error}</ErrorText>
      {(data?.polls ?? []).map((poll) => (
        <Card key={poll.id} paper="yellow">
          <PollSlip poll={poll} people={data?.people ?? []} onChanged={reload} />
        </Card>
      ))}
    </>
  );
}

type PollSlipProps = {
  poll: Poll;
  people: Person[];
  onChanged: () => void;
  onVoted?: () => void;
  /** Left out where the slip already says who's asking. */
  asker?: boolean;
};

/** What's written on one poll. Tap a choice to vote, tap it again to take the vote back. */
export function PollSlip({ poll, people, onChanged, onVoted, asker = true }: PollSlipProps) {
  const { session, role } = useSession();
  const { run, busy, error } = useAction(onChanged);
  const [confirming, setConfirming] = useState(false);

  const me = session?.user.id ?? '';
  const nameOf = (userId: string) => (userId === me ? 'You' : (people.find((person) => person.userId === userId)?.name ?? 'Someone'));
  const open = isPollOpen(poll, new Date());
  const mine = myChoice(poll, me);
  const won = winners(poll);

  function vote(optionId: string) {
    onVoted?.();
    run(() => votePoll(poll.id, optionId === mine ? null : optionId));
  }

  function remove() {
    if (!confirming) return setConfirming(true);
    run(() => deletePoll(poll.id));
  }

  return (
    <>
      <View>
        <ThemedText type="headline" accessibilityRole="header">
          {poll.question}
        </ThemedText>
        <ThemedText type="small">
          {asker ? `${nameOf(poll.createdBy)} asked · ` : ''}
          {open ? `${asker ? 'closes' : 'Closes'} ${formatWhen(poll.closesAt)}` : pollResult(won)}
        </ThemedText>
      </View>
      <Tear />
      <View>
        {poll.options.map((option) => (
          <VoteRow
            key={option.id}
            role="radio"
            label={option.label}
            voters={people.filter((person) => option.voters.includes(person.userId))}
            me={me}
            named
            selected={option.id === mine}
            leading={won.includes(option.label) ? (won.length > 1 ? 'tied' : open ? 'winning' : 'won') : undefined}
            onPress={open ? () => vote(option.id) : undefined}
          />
        ))}
      </View>
      <ErrorText>{error}</ErrorText>
      {confirming || !open ? (
        role === 'owner' || poll.createdBy === me ? (
          <Button title={confirming ? 'Tap again to delete' : 'Delete poll'} variant="danger" onPress={remove} busy={busy} />
        ) : null
      ) : null}
    </>
  );
}

function pollResult(won: string[]): string {
  if (won.length === 0) return 'closed, nobody voted';
  return won.length === 1 ? `${won[0]} won` : `a tie between ${won.join(' and ')}`;
}
