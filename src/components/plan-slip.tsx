import { StyleSheet, View } from 'react-native';

import { Button, ErrorText } from '@/components/form';
import { Tear } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { VoteRow } from '@/components/vote-row';
import { Spacing } from '@/constants/theme';
import { useAnswer } from '@/hooks/use-answer';
import type { Person } from '@/lib/people';
import { bestOption, formatDay, formatTime } from '@/lib/plan-times';
import type { Plan } from '@/lib/plans';

type PlanSlipProps = { plan: Plan; people: Person[]; me: string; onSaved: () => void };

/** A plan you can answer without leaving Home: tick what works, then send. */
export function PlanSlip({ plan, people, me, onSaved }: PlanSlipProps) {
  const { picked, toggle, save, busy, error, noTimes, buttonTitle } = useAnswer(plan, me, onSaved);
  const members = people.filter((person) => person.active);
  // Your own tick shows straight away. Everyone else's are what they've sent.
  const votersOf = (option: { id: string; voters: string[] }) =>
    members.filter((person) => (person.userId === me ? picked.includes(option.id) : option.voters.includes(person.userId)));
  const bestTime = bestOption(plan.times)?.id;
  const bestPlace = bestOption(plan.places)?.id;

  return (
    <>
      <View>
        <ThemedText type="headline" accessibilityRole="header">
          When works for {plan.title}?
        </ThemedText>
        <ThemedText type="small">
          {plan.answered.length} of {members.length} have answered
        </ThemedText>
      </View>
      <Tear />
      <View>
        {plan.times.map((time) => (
          <VoteRow
            key={time.id}
            role="checkbox"
            label={formatDay(time.startsAt)}
            note={formatTime(time.startsAt)}
            voters={votersOf(time)}
            me={me}
            selected={picked.includes(time.id)}
            leading={time.id === bestTime ? 'best so far' : undefined}
            onPress={() => toggle(time.id)}
          />
        ))}
      </View>
      {plan.places.length > 0 ? (
        <View>
          <ThemedText type="smallBold" style={styles.where}>
            Where would you go?
          </ThemedText>
          {plan.places.map((place) => (
            <VoteRow
              key={place.id}
              role="checkbox"
              label={place.place}
              voters={votersOf(place)}
              me={me}
              selected={picked.includes(place.id)}
              leading={place.id === bestPlace ? 'best so far' : undefined}
              onPress={() => toggle(place.id)}
            />
          ))}
        </View>
      ) : null}
      <ErrorText>{error}</ErrorText>
      {/* Quiet until a time is ticked, so "none of these" isn't tapped by mistake. */}
      <Button title={buttonTitle} variant={noTimes ? 'secondary' : 'primary'} onPress={save} busy={busy} />
    </>
  );
}

const styles = StyleSheet.create({
  where: { paddingTop: Spacing.two },
});
