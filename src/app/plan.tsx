import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Avatar, Faces } from '@/components/avatar';
import { Comments } from '@/components/comments';
import { Button, Choice, ErrorText } from '@/components/form';
import { Ledger } from '@/components/ledger';
import { Loading } from '@/components/loading';
import { NudgeButton } from '@/components/nudge-button';
import { PlanPhotos } from '@/components/plan-photos';
import { PlanVotes } from '@/components/plan-slip';
import { Card, Screen, Section, Tear } from '@/components/screen';
import { Stamp } from '@/components/stamp';
import { ThemedText } from '@/components/themed-text';
import { DateStub } from '@/components/ticket';
import { MinTap, Spacing } from '@/constants/theme';
import { useNudges } from '@/hooks/use-nudges';
import { usePlans } from '@/hooks/use-plans';
import { successHaptic } from '@/lib/haptics';
import { nudgeAboutPlan, nudgedAboutPlan } from '@/lib/nudges';
import { listNames, type Person } from '@/lib/people';
import { planMessage, whatsAppUrl } from '@/lib/plan-share';
import { bestOption, formatTime, formatWhen } from '@/lib/plan-times';
import { cancelPlan, confirmPlan, isVotingOpen, lastTime, stillToAnswer, type Plan } from '@/lib/plans';
import { useSession } from '@/lib/session';

const WAITING_SHOWN = 5;
const FACES_SHOWN = 6;

/** One plan: answer it, see who hasn't, and confirm or cancel it. */
export default function PlanScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, group, role } = useSession();
  const { people, plans, error, reload } = usePlans(group?.id);
  const { nudges, reload: reloadNudges } = useNudges(group?.id);
  const [confirmedHere, setConfirmedHere] = useState(false);

  const me = session?.user.id ?? '';
  const everyone = people ?? [];
  const plan = plans?.find((candidate) => candidate.id === id);
  const nameOf = (userId: string) => (userId === me ? 'You' : (everyone.find((person) => person.userId === userId)?.name ?? 'Someone'));

  if (!plan) {
    return (
      <Screen title="Plan">
        <ErrorText>{error}</ErrorText>
        {error ? <Button title="Try again" icon="refresh" variant="secondary" onPress={reload} /> : null}
        {!plans && !error ? <Loading /> : null}
        {plans ? (
          <>
            <ThemedText>This plan was cancelled or no longer exists.</ThemedText>
            <Button title="See all plans" variant="secondary" onPress={() => router.replace('/plans')} />
          </>
        ) : null}
      </Screen>
    );
  }

  const now = new Date();
  const open = isVotingOpen(plan, now);
  const upcoming = lastTime(plan) > now;
  // The slip above already asks you, so this is about everyone else.
  const waiting = stillToAnswer(plan, everyone).filter((person) => person.userId !== me);
  const canManage = upcoming && (plan.createdBy === me || role === 'owner');

  return (
    <Screen title={plan.title} subtitle={`${nameOf(plan.createdBy)} made this plan.`}>
      <ErrorText>{error}</ErrorText>
      {plan.confirmedTime ? (
        <Ticket plan={plan} people={everyone} nameOf={nameOf} upcoming={upcoming} justConfirmed={confirmedHere} />
      ) : (
        <>
          <Card>
            <PlanVotes plan={plan} people={everyone} me={me} title={open ? 'When works for you?' : 'Voting has closed'} named onSaved={reload} />
          </Card>
          {waiting.length > 0 ? (
            <Section title={open ? 'Waiting for' : "Didn't answer"}>
              <Ledger items={waiting} keyOf={(person) => person.userId} show={WAITING_SHOWN} what="people">
                {(person) => (
                  <View style={styles.person}>
                    <Avatar person={person} size={36} />
                    <ThemedText style={styles.grow}>{person.name}</ThemedText>
                    {open ? (
                      <NudgeButton
                        name={person.name}
                        nudged={nudgedAboutPlan(nudges ?? [], plan.id, person.userId, now)}
                        onNudge={() => nudgeAboutPlan(plan.id, person.userId)}
                        onDone={reloadNudges}
                      />
                    ) : null}
                  </View>
                )}
              </Ledger>
            </Section>
          ) : null}
          {canManage ? (
            <Finalise
              plan={plan}
              members={everyone.filter((person) => person.active).length}
              main={plan.answered.includes(me) || !open}
              onConfirmed={() => {
                setConfirmedHere(true);
                reload();
              }}
            />
          ) : null}
        </>
      )}
      {upcoming ? <ShareToWhatsApp plan={plan} /> : null}
      {plan.confirmedTime && !upcoming ? <PlanPhotos planId={plan.id} nameOf={nameOf} /> : null}
      <Comments kind="plan" id={plan.id} people={everyone} nameOf={nameOf} />
      {canManage ? <CancelPlan plan={plan} /> : null}
    </Screen>
  );
}

type TicketProps = { plan: Plan; people: Person[]; nameOf: (userId: string) => string; upcoming: boolean; justConfirmed: boolean };

/** What was decided: the date on the stub, then when, where and who can make it. Stamped until the day has passed. */
function Ticket({ plan, people, nameOf, upcoming, justConfirmed }: TicketProps) {
  const when = lastTime(plan);
  const voters = people.filter((person) => plan.confirmedTime?.voters.includes(person.userId));
  const names = listNames(voters.map((person) => nameOf(person.userId)));
  const works = voters.length > 0 ? `${names} said this works.` : 'Nobody has said this time works.';
  const status = upcoming ? "It's on" : 'Been and gone';
  const day = when.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <Card>
      <View
        style={styles.ticket}
        accessible
        accessibilityLabel={[`${status}. ${day}`, formatTime(when), plan.confirmedPlace?.place].filter(Boolean).join(', ') + `. ${works}`}>
        <DateStub at={when} />
        <View style={[styles.grow, styles.ticketWords, upcoming && styles.stampRoom]}>
          {upcoming ? null : <ThemedText type="smallBold">{status}</ThemedText>}
          <ThemedText type="headline">{formatTime(when)}</ThemedText>
          {plan.confirmedPlace ? <ThemedText type="strong">{plan.confirmedPlace.place}</ThemedText> : null}
          <View style={styles.voters}>
            <Faces people={voters.slice(0, FACES_SHOWN)} size={30} />
            <ThemedText type="small">{works}</ThemedText>
          </View>
          {upcoming ? <Stamp still={!justConfirmed}>It&apos;s on</Stamp> : null}
        </View>
      </View>
    </Card>
  );
}

type FinaliseProps = {
  plan: Plan;
  members: number;
  /** Whether this is the thing to do now. It isn't while your own answer is missing. */
  main: boolean;
  onConfirmed: () => void;
};

/** For whoever made the plan and the group's owner. Starts from the most popular choices, so it's usually one tap. */
function Finalise({ plan, members, main, onConfirmed }: FinaliseProps) {
  const [timeId, setTimeId] = useState<string | null>(null);
  const [placeId, setPlaceId] = useState<string | null>(null);
  const [changing, setChanging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const now = new Date();
  const times = plan.times.filter((time) => time.startsAt > now);
  const time = times.find((option) => option.id === timeId) ?? bestOption(times) ?? times[0];
  const place = plan.places.find((option) => option.id === placeId) ?? bestOption(plan.places) ?? plan.places[0] ?? null;

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await confirmPlan(plan.id, time.id, place?.id ?? null);
      successHaptic();
      onConfirmed();
    } catch (confirmError) {
      setError((confirmError as { message?: string }).message ?? 'Something went wrong. Try again.');
    }
    setBusy(false);
  }

  return (
    <Card title="Make it final">
      <View style={styles.choice}>
        <View style={styles.grow}>
          <ThemedText type="strong">{formatWhen(time.startsAt)}</ThemedText>
          {place ? <ThemedText>{place.place}</ThemedText> : null}
          <ThemedText type="small">
            Works for {time.voters.length} of {members}.
          </ThemedText>
        </View>
        {!changing && (times.length > 1 || plan.places.length > 1) ? (
          <Button title="Change" compact variant="secondary" onPress={() => setChanging(true)} disabled={busy} />
        ) : null}
      </View>
      {changing ? (
        <>
          <Tear />
          <View style={styles.wrap}>
            {times.map((option) => (
              <Choice key={option.id} role="radio" label={formatWhen(option.startsAt)} selected={option.id === time.id} onPress={() => setTimeId(option.id)} />
            ))}
          </View>
          {plan.places.length > 1 ? (
            <View style={[styles.wrap, styles.places]}>
              {plan.places.map((option) => (
                <Choice key={option.id} role="radio" label={option.place} selected={option.id === place?.id} onPress={() => setPlaceId(option.id)} />
              ))}
            </View>
          ) : null}
        </>
      ) : null}
      <ErrorText>{error}</ErrorText>
      <Button title="Confirm plan" icon="check" variant={main ? 'primary' : 'secondary'} onPress={confirm} busy={busy} />
    </Card>
  );
}

/** Calls the whole thing off, in two taps. */
function CancelPlan({ plan }: { plan: Plan }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function cancel() {
    if (!confirming) return setConfirming(true);
    setBusy(true);
    setError(null);
    try {
      await cancelPlan(plan.id);
      if (router.canGoBack()) router.back();
      else router.replace('/plans');
    } catch (cancelError) {
      setError((cancelError as { message?: string }).message ?? 'Something went wrong. Try again.');
    }
    setBusy(false);
  }

  return (
    <View style={styles.cancel}>
      <ErrorText>{error}</ErrorText>
      <Button title={confirming ? 'Tap again to cancel it' : 'Cancel plan'} variant="danger" onPress={cancel} busy={busy} />
    </View>
  );
}

/** Takes the plan back to the group chat, with the message already written. */
function ShareToWhatsApp({ plan }: { plan: Plan }) {
  const [error, setError] = useState<string | null>(null);

  async function share() {
    setError(null);
    try {
      const url = whatsAppUrl(planMessage(plan, new Date()));
      // On the web, openURL would replace Huddle in this tab.
      if (Platform.OS === 'web') window.open(url, '_blank', 'noopener');
      else await Linking.openURL(url);
    } catch {
      setError('Could not open WhatsApp.');
    }
  }

  return (
    <>
      <Button title="Share to WhatsApp" icon="share" variant={plan.confirmedTime ? 'primary' : 'secondary'} onPress={share} />
      <ErrorText>{error}</ErrorText>
    </>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  person: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two + Spacing.half, minHeight: MinTap },
  ticket: { flexDirection: 'row', gap: Spacing.two + Spacing.half },
  ticketWords: { gap: Spacing.half },
  // The stamp lands in the corner, under the words.
  stampRoom: { paddingBottom: 60 },
  voters: { gap: Spacing.one, paddingTop: Spacing.two, alignItems: 'flex-start' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  places: { paddingTop: Spacing.one },
  choice: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  // Well away from everything else.
  cancel: { gap: Spacing.two, paddingTop: Spacing.four },
});
