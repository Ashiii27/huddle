import { router } from 'expo-router';
import { Fragment, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Faces } from '@/components/avatar';
import { Button, ErrorText } from '@/components/form';
import { DayMark, Ledger } from '@/components/ledger';
import { Loading } from '@/components/loading';
import { Pile } from '@/components/pile';
import { planSlip } from '@/components/plan-slip';
import { RowLink } from '@/components/row-link';
import { Card, Columns, Screen, Section, Tear } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { PlanTicket } from '@/components/ticket';
import { Spacing } from '@/constants/theme';
import { useNudges } from '@/hooks/use-nudges';
import { usePlans } from '@/hooks/use-plans';
import { needsMe } from '@/lib/needs-me';
import { listNames, type Person } from '@/lib/people';
import { bestOption, formatWhen } from '@/lib/plan-times';
import { isVotingOpen, lastTime, stillToAnswer, type Plan } from '@/lib/plans';
import { useSession } from '@/lib/session';

const PAST_SHOWN = 5;
/** More names than this and "waiting for" stops being a quick read. */
const NAMES_SHOWN = 3;

/** Plans: the ones waiting for you, what's on, what's still being decided, and what's been. */
export default function PlansScreen() {
  const { session, group } = useSession();
  const { people, plans, error, reload } = usePlans(group?.id);
  const { nudges, reload: reloadNudges } = useNudges(group?.id);
  const [answered, setAnswered] = useState<string | null>(null);

  const now = new Date();
  const me = session?.user.id ?? '';
  const everyone = people ?? [];
  const ahead = (plans ?? []).filter((plan) => lastTime(plan) > now).sort((a, b) => lastTime(a).getTime() - lastTime(b).getTime());
  const confirmed = ahead.filter((plan) => plan.confirmedTime);
  const past = (plans ?? [])
    .filter((plan) => plan.confirmedTime && lastTime(plan) <= now)
    .sort((a, b) => lastTime(b).getTime() - lastTime(a).getTime());

  const needs = needsMe({ plans: ahead, polls: [], payments: [], nudges: nudges ?? [], askers: [], votedHere: [], me, now });
  const slips = needs.flatMap((need) =>
    need.kind !== 'plan'
      ? []
      : planSlip({
          plan: need.plan,
          nudger: need.nudger,
          people: everyone,
          me,
          onSaved: () => {
            setAnswered(need.key);
            reload();
          },
        }),
  );
  const deciding = ahead.filter((plan) => !plan.confirmedTime && !needs.some((need) => need.kind === 'plan' && need.plan.id === plan.id));

  const makeOne = <Button title="Make a plan" icon="edit_calendar" variant={slips.length > 0 ? 'secondary' : 'primary'} onPress={() => router.push('/new-plan')} />;
  const subtitle = slips.length > 0 ? `${slips.length} waiting for your answer.` : group?.name;

  return (
    <Screen title="Plans" subtitle={plans ? subtitle : undefined} wide={(plans ?? []).length > 0}>
      <ErrorText>{error}</ErrorText>
      {error ? (
        <Button
          title="Try again"
          icon="refresh"
          variant="secondary"
          onPress={() => {
            reload();
            reloadNudges();
          }}
        />
      ) : null}
      {!plans && !error ? <Loading /> : null}
      {plans ? (
        <Columns>
          {[
            <Fragment key="yours">
              {slips.length > 0 ? <Pile slips={slips} done={answered} onOpen={router.push} /> : null}
              {ahead.length === 0 ? (
                <Card>
                  <ThemedText type="headline" accessibilityRole="header">
                    Nothing planned yet
                  </ThemedText>
                  <ThemedText>Offer a few times, let everyone tick what works, then confirm the best one. No more “when are you free?”</ThemedText>
                  <Tear />
                  {makeOne}
                </Card>
              ) : (
                makeOne
              )}
            </Fragment>,
            <Fragment key="rest">
              {confirmed.length > 0 ? (
                <Section title="It's on">
                  <View style={styles.tickets}>
                    {confirmed.map((plan) => (
                      <PlanTicket key={plan.id} plan={plan} />
                    ))}
                  </View>
                </Section>
              ) : null}
              {deciding.length > 0 ? (
                <Section title="Still deciding">
                  <Ledger items={deciding} keyOf={(plan) => plan.id}>
                    {(plan) => <DecidingRow plan={plan} waiting={stillToAnswer(plan, everyone)} me={me} now={now} />}
                  </Ledger>
                </Section>
              ) : null}
              {past.length > 0 ? (
                <Section title="Been and gone">
                  <Ledger items={past} keyOf={(plan) => plan.id} show={PAST_SHOWN} what="plans">
                    {(plan) => (
                      <RowLink
                        href={{ pathname: '/plan', params: { id: plan.id } }}
                        label={`${plan.title}, ${lastTime(plan).toLocaleDateString('en-IN', { day: 'numeric', month: 'long' })}`}
                        lead={<DayMark at={lastTime(plan)} />}>
                        <ThemedText>{plan.title}</ThemedText>
                        {plan.confirmedPlace ? (
                          <ThemedText type="small" themeColor="textSecondary">
                            {plan.confirmedPlace.place}
                          </ThemedText>
                        ) : null}
                      </RowLink>
                    )}
                  </Ledger>
                </Section>
              ) : null}
            </Fragment>,
          ]}
        </Columns>
      ) : null}
    </Screen>
  );
}

/** A plan you've answered that isn't confirmed: which time is ahead, and who everyone's waiting for. */
function DecidingRow({ plan, waiting, me, now }: { plan: Plan; waiting: Person[]; me: string; now: Date }) {
  const best = bestOption(plan.times);
  const ahead = best ? `${formatWhen(best.startsAt)} is ahead` : 'No votes yet';
  const names = waiting.map((person) => (person.userId === me ? 'you' : person.name));
  const shown = names.length > NAMES_SHOWN ? [...names.slice(0, NAMES_SHOWN - 1), `${names.length - NAMES_SHOWN + 1} more`] : names;
  const answers = names.length === 0 ? 'Everyone has answered' : isVotingOpen(plan, now) ? `Waiting for ${listNames(shown)}` : 'Voting has closed';
  return (
    <RowLink
      href={{ pathname: '/plan', params: { id: plan.id } }}
      label={`${plan.title}. ${ahead}. ${answers}`}
      end={waiting.length > 0 ? <Faces people={waiting.slice(0, NAMES_SHOWN)} /> : undefined}>
      <ThemedText type="strong">{plan.title}</ThemedText>
      <ThemedText type="small">{ahead}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {answers}
      </ThemedText>
    </RowLink>
  );
}

const styles = StyleSheet.create({
  tickets: { gap: Spacing.three },
});
