import { StyleSheet, View } from 'react-native';

import { Button, ErrorText } from '@/components/form';
import { Icon } from '@/components/icon';
import type { Slip } from '@/components/pile';
import { Tear } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { VoteRow } from '@/components/vote-row';
import { Spacing } from '@/constants/theme';
import { useAnswer } from '@/hooks/use-answer';
import type { Person } from '@/lib/people';
import { bestOption, formatDay, formatTime, formatWhen } from '@/lib/plan-times';
import { isVotingOpen, type Plan } from '@/lib/plans';

type PlanVotesProps = {
  plan: Plan;
  people: Person[];
  me: string;
  /** The question at the top. */
  title: string;
  /** Writes out who picked what, for the page about this one plan. */
  named?: boolean;
  onSaved: () => void;
};

/** What's on a plan's slip: every time and place with its votes. While voting is open, tick what works and send it. */
export function PlanVotes({ plan, people, me, title, named, onSaved }: PlanVotesProps) {
  const { picked, toggle, save, busy, error, noTimes, changed, buttonTitle } = useAnswer(plan, me, onSaved);
  const open = isVotingOpen(plan, new Date());
  const members = people.filter((person) => person.active);
  // Your own tick shows straight away. Everyone else's are what they've sent.
  const votersOf = (option: { id: string; voters: string[] }) =>
    members.filter((person) => (person.userId === me ? picked.includes(option.id) : option.voters.includes(person.userId)));
  const bestTime = bestOption(plan.times)?.id;
  const bestPlace = bestOption(plan.places)?.id;

  const row = (option: { id: string; voters: string[] }, label: string, note?: string) => (
    <VoteRow
      key={option.id}
      role="checkbox"
      label={label}
      note={note}
      voters={votersOf(option)}
      me={me}
      named={named}
      selected={picked.includes(option.id)}
      leading={option.id !== bestTime && option.id !== bestPlace ? undefined : open ? 'best so far' : 'most votes'}
      onPress={open ? () => toggle(option.id) : undefined}
    />
  );

  return (
    <>
      <View>
        <ThemedText type="headline" accessibilityRole="header">
          {title}
        </ThemedText>
        <ThemedText type="small">
          {plan.answered.length} of {members.length} have answered{open && plan.votesCloseAt ? `. Closes ${formatWhen(plan.votesCloseAt)}` : ''}
        </ThemedText>
      </View>
      <Tear />
      <View>{plan.times.map((time) => row(time, formatDay(time.startsAt), formatTime(time.startsAt)))}</View>
      {plan.places.length > 0 ? (
        <View>
          <ThemedText type="smallBold" style={styles.where}>
            {open ? 'Where would you go?' : 'Where'}
          </ThemedText>
          {plan.places.map((place) => row(place, place.place))}
        </View>
      ) : null}
      <ErrorText>{error}</ErrorText>
      {!open ? null : changed ? (
        // Quiet until a time is ticked, so "none of these" isn't tapped by mistake.
        <Button title={buttonTitle} variant={noTimes ? 'secondary' : 'primary'} onPress={save} busy={busy} />
      ) : (
        <View style={styles.saved} accessible accessibilityLiveRegion="polite">
          <Icon name="check" size={20} />
          <ThemedText type="small" style={styles.grow}>
            Your answer is in. Tap a row to change it.
          </ThemedText>
        </View>
      )}
    </>
  );
}

type PlanSlipInput = { plan: Plan; nudger: string | null; people: Person[]; me: string; onSaved: () => void };

/** A plan waiting for your answer, as a slip for the pile on Home and Plans. */
export function planSlip({ plan, nudger, people, me, onSaved }: PlanSlipInput): Slip {
  const asker = nudger ?? plan.createdBy;
  const name = asker === me ? 'You' : (people.find((person) => person.userId === asker)?.name ?? 'Someone');
  const title = `When works for ${plan.title}?`;
  return {
    key: `plan-${plan.id}`,
    paper: 'white',
    from: people.filter((person) => person.userId === asker),
    why: `${name} ${nudger ? 'nudged you' : 'suggested this'}`,
    chased: nudger !== null,
    title,
    more: { label: 'See the plan', href: { pathname: '/plan', params: { id: plan.id } } },
    front: <PlanVotes plan={plan} people={people} me={me} title={title} onSaved={onSaved} />,
  };
}

const styles = StyleSheet.create({
  where: { paddingTop: Spacing.two },
  // As tall as the button it replaces, so nothing below it moves.
  saved: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 48 },
  grow: { flex: 1 },
});
