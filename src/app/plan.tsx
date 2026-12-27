import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Choice, ErrorText } from '@/components/form';
import { Card, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { usePlans } from '@/hooks/use-plans';
import { successHaptic } from '@/lib/haptics';
import { bestOption, formatWhen } from '@/lib/plan-times';
import { answerPlan, cancelPlan, confirmPlan, isVotingOpen, lastTime, type Plan } from '@/lib/plans';
import { useSession } from '@/lib/session';

type Shared = { plan: Plan; me: string; nameOf: (userId: string) => string; onChanged: () => void };

/** One plan: answer it, see what everyone said, and confirm or cancel it. */
export default function PlanScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, group, role } = useSession();
  const { people, plans, error, reload } = usePlans(group?.id);

  const me = session?.user.id ?? '';
  const plan = plans?.find((candidate) => candidate.id === id);
  const names = new Map(people?.map((person) => [person.userId, person.name]));
  const nameOf = (userId: string) => (userId === me ? 'You' : (names.get(userId) ?? 'Someone'));

  if (!plan) {
    return (
      <Screen title="Plan">
        <ErrorText>{error}</ErrorText>
        {error ? (
          <Button title="Try again" variant="secondary" onPress={reload} />
        ) : (
          <ThemedText themeColor="textSecondary">{plans ? 'This plan was cancelled or no longer exists.' : 'Loading…'}</ThemedText>
        )}
      </Screen>
    );
  }

  const now = new Date();
  const open = isVotingOpen(plan, now);
  const upcoming = lastTime(plan) > now;
  const waiting = (people ?? []).filter((person) => person.active && !plan.answered.includes(person.userId));
  const canManage = upcoming && (plan.createdBy === me || role === 'owner');
  const shared = { plan, me, nameOf, onChanged: reload };

  return (
    <Screen title={plan.title} subtitle={`${nameOf(plan.createdBy)} made this plan.`}>
      <ErrorText>{error}</ErrorText>
      {plan.confirmedTime ? (
        <Card title={upcoming ? "It's on" : 'Been and gone'}>
          <ThemedText>{formatWhen(plan.confirmedTime.startsAt)}</ThemedText>
          {plan.confirmedPlace ? <ThemedText>{plan.confirmedPlace.place}</ThemedText> : null}
          <ThemedText type="small" themeColor="textSecondary">
            {plan.confirmedTime.voters.length > 0
              ? `Said this works: ${plan.confirmedTime.voters.map(nameOf).join(', ')}`
              : 'Nobody has said this time works.'}
          </ThemedText>
        </Card>
      ) : (
        <>
          <ThemedText type="small" themeColor="textSecondary">
            {!open
              ? 'Voting has closed.'
              : plan.votesCloseAt
                ? `Voting closes ${formatWhen(plan.votesCloseAt)}.`
                : 'Voting is open until the plan is confirmed.'}
          </ThemedText>
          <Answers {...shared} open={open} />
          <Card title={waiting.length === 0 ? 'Everyone has answered' : 'Waiting for'}>
            {waiting.length > 0 ? (
              <ThemedText type="small" themeColor="textSecondary">
                {waiting.map((person) => nameOf(person.userId)).join(', ')}
              </ThemedText>
            ) : null}
          </Card>
        </>
      )}
      {canManage ? <Manage {...shared} /> : null}
    </Screen>
  );
}

/** The options with everyone's votes. While voting is open, tick what works for you. */
function Answers({ plan, me, nameOf, onChanged, open }: Shared & { open: boolean }) {
  const { group } = useSession();
  const answered = plan.answered.includes(me);
  const saved = [...plan.times, ...plan.places].filter((option) => option.voters.includes(me)).map((option) => option.id);
  const [draft, setDraft] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const picked = draft ?? saved;
  const noTimes = !plan.times.some((time) => picked.includes(time.id));
  const changed = !answered || picked.length !== saved.length || picked.some((id) => !saved.includes(id));

  const toggle = (id: string) => setDraft(picked.includes(id) ? picked.filter((other) => other !== id) : [...picked, id]);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await answerPlan(plan.id, picked);
      successHaptic();
      onChanged();
    } catch (saveError) {
      setError((saveError as { message?: string }).message ?? 'Could not save your answer.');
    }
    setBusy(false);
  }

  const bestTime = bestOption(plan.times)?.id;
  const bestPlace = bestOption(plan.places)?.id;
  const row = (option: { id: string; voters: string[] }, label: string, best: boolean) => (
    <View key={option.id} style={styles.option}>
      {open ? (
        <Choice role="checkbox" label={label} selected={picked.includes(option.id)} onPress={() => toggle(option.id)} />
      ) : (
        <ThemedText>{label}</ThemedText>
      )}
      <ThemedText type="small" themeColor="textSecondary">
        {option.voters.length === 0 ? 'Nobody yet' : `${option.voters.length}: ${option.voters.map(nameOf).join(', ')}`}
        {best ? ' · best so far' : ''}
      </ThemedText>
    </View>
  );

  return (
    <>
      <Card title={open ? 'When works for you?' : 'When'}>
        {plan.times.map((time) => row(time, formatWhen(time.startsAt), time.id === bestTime))}
      </Card>
      {plan.places.length > 0 ? (
        <Card title={open ? 'Where would you go?' : 'Where'}>
          {plan.places.map((place) => row(place, place.place, place.id === bestPlace))}
        </Card>
      ) : null}
      <ErrorText>{error}</ErrorText>
      {open ? (
        <Button
          title={!changed ? 'Answer saved' : noTimes ? 'None of these times work' : answered ? 'Update my answer' : 'Send my answer'}
          onPress={save}
          busy={busy}
          disabled={!changed}
          color={group?.color}
        />
      ) : null}
    </>
  );
}

/** For the person who made the plan and the group owner. Starts from the most popular options. */
function Manage({ plan, onChanged }: Shared) {
  const [timeId, setTimeId] = useState<string | null>(null);
  const [placeId, setPlaceId] = useState<string | null>(null);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [busy, setBusy] = useState<'confirm' | 'cancel' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const now = new Date();
  const times = plan.times.filter((time) => time.startsAt > now);
  const time = times.find((option) => option.id === timeId) ?? bestOption(times) ?? times[0];
  const place = plan.places.find((option) => option.id === placeId) ?? bestOption(plan.places) ?? plan.places[0] ?? null;

  async function run(kind: 'confirm' | 'cancel', action: () => Promise<void>, done: () => void) {
    setBusy(kind);
    setError(null);
    try {
      await action();
      done();
    } catch (actionError) {
      setError((actionError as { message?: string }).message ?? 'Something went wrong. Try again.');
    }
    setBusy(null);
  }

  function confirm() {
    run('confirm', () => confirmPlan(plan.id, time.id, place?.id ?? null), () => {
      successHaptic();
      onChanged();
    });
  }

  function cancel() {
    if (!confirmingCancel) return setConfirmingCancel(true);
    run('cancel', () => cancelPlan(plan.id), () => (router.canGoBack() ? router.back() : router.replace('/plans')));
  }

  return (
    <Card title={plan.confirmedTime ? 'Change of plan?' : 'Make it final'}>
      {!plan.confirmedTime ? (
        <>
          <View style={styles.wrap}>
            {times.map((option) => (
              <Choice
                key={option.id}
                role="radio"
                label={formatWhen(option.startsAt)}
                selected={option.id === time.id}
                onPress={() => setTimeId(option.id)}
              />
            ))}
          </View>
          {plan.places.length > 0 ? (
            <View style={styles.wrap}>
              {plan.places.map((option) => (
                <Choice
                  key={option.id}
                  role="radio"
                  label={option.place}
                  selected={option.id === place?.id}
                  onPress={() => setPlaceId(option.id)}
                />
              ))}
            </View>
          ) : null}
          <Button title="Confirm plan" variant="secondary" onPress={confirm} busy={busy === 'confirm'} disabled={busy !== null} />
        </>
      ) : null}
      <ErrorText>{error}</ErrorText>
      <Button
        title={confirmingCancel ? 'Tap again to cancel it' : 'Cancel plan'}
        variant="danger"
        onPress={cancel}
        busy={busy === 'cancel'}
        disabled={busy !== null}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  option: { gap: Spacing.one, alignItems: 'flex-start' },
});
