import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, ErrorText, TextAction } from '@/components/form';
import { Icon } from '@/components/icon';
import { Ledger } from '@/components/ledger';
import { Card, Section, Tear } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { VoteRow } from '@/components/vote-row';
import { MinTap, Spacing } from '@/constants/theme';
import { useAction } from '@/hooks/use-action';
import { useChoice } from '@/hooks/use-choice';
import { useGroupData } from '@/hooks/use-group-data';
import type { Person } from '@/lib/people';
import { formatWhen } from '@/lib/plan-times';
import { deletePoll, isPollOpen, loadGroupPolls, myChoice, votePoll, winners, withMyVote, type Poll } from '@/lib/polls';
import { useSession } from '@/lib/session';

const CLOSED_SHOWN = 3;

/** Every poll, and a way to ask one. Open ones are slips to vote on. Closed ones are a line each, until you tap them. */
export function Polls() {
  const { group } = useSession();
  const { data, error, reload } = useGroupData(group?.id, loadGroupPolls);
  const [showing, setShowing] = useState<string | null>(null);

  const now = new Date();
  const people = data?.people ?? [];
  const open = (data?.polls ?? []).filter((poll) => isPollOpen(poll, now));
  const closed = (data?.polls ?? []).filter((poll) => !isPollOpen(poll, now));
  const slip = (poll: Poll) => (
    <Card key={poll.id} paper="yellow">
      <PollSlip poll={poll} people={people} onChanged={reload} />
    </Card>
  );

  return (
    <Section title="Questions">
      <ErrorText>{error}</ErrorText>
      {open.length > 0 ? <View style={styles.slips}>{open.map(slip)}</View> : null}
      <Button title="Ask the group something" icon="how_to_vote" variant="secondary" onPress={() => router.push('/new-poll')} />
      {closed.length > 0 ? (
        <Ledger items={closed} keyOf={(poll) => poll.id} show={CLOSED_SHOWN} what="answers">
          {(poll) => (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${poll.question} ${pollResult(winners(poll))}`}
                aria-expanded={showing === poll.id}
                onPress={() => setShowing(showing === poll.id ? null : poll.id)}
                style={({ pressed }) => [styles.closed, pressed && styles.pressed]}>
                <View style={styles.grow}>
                  <ThemedText type="strong">{poll.question}</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {pollResult(winners(poll))}
                  </ThemedText>
                </View>
                <Icon name={showing === poll.id ? 'expand_less' : 'expand_more'} color="textSecondary" />
              </Pressable>
              {showing === poll.id ? <View style={styles.shown}>{slip(poll)}</View> : null}
            </>
          )}
        </Ledger>
      ) : null}
    </Section>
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
export function PollSlip({ poll: saved, people, onChanged, onVoted, asker = true }: PollSlipProps) {
  const { session, role } = useSession();
  const { run, busy, error } = useAction(onChanged);
  const vote = useChoice(myChoice(saved, session?.user.id ?? ''), onChanged);
  const [confirming, setConfirming] = useState(false);

  const me = session?.user.id ?? '';
  const nameOf = (userId: string) => (userId === me ? 'You' : (people.find((person) => person.userId === userId)?.name ?? 'Someone'));
  const open = isPollOpen(saved, new Date());
  const mine = vote.value;
  const poll = withMyVote(saved, me, mine);
  const won = winners(poll);

  function choose(optionId: string) {
    onVoted?.();
    const next = optionId === mine ? null : optionId;
    vote.choose(next, () => votePoll(poll.id, next));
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
            onPress={open ? () => choose(option.id) : undefined}
          />
        ))}
      </View>
      <ErrorText>{vote.error ?? error}</ErrorText>
      {/* Home's slips are for answering, so there's no deleting there. While it's open, voting matters more. */}
      {asker && (role === 'owner' || poll.createdBy === me) ? (
        open ? (
          <View style={styles.quiet}>
            <TextAction title={confirming ? 'Tap again to delete' : 'Delete poll'} onPress={remove} />
          </View>
        ) : (
          <Button title={confirming ? 'Tap again to delete' : 'Delete poll'} variant="danger" onPress={remove} busy={busy} />
        )
      ) : null}
    </>
  );
}

function pollResult(won: string[]): string {
  if (won.length === 0) return 'Closed, nobody voted';
  return won.length === 1 ? `${won[0]} won` : `A tie between ${won.join(' and ')}`;
}

const styles = StyleSheet.create({
  // Room to tap, without the slip looking empty at the bottom.
  quiet: { marginVertical: -Spacing.two },
  slips: { gap: Spacing.three },
  closed: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: MinTap },
  shown: { paddingVertical: Spacing.two },
  grow: { flex: 1 },
  pressed: { opacity: 0.6 },
});
