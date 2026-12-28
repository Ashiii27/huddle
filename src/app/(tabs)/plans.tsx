import { Link, router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, ErrorText } from '@/components/form';
import { Card, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { usePlans } from '@/hooks/use-plans';
import { formatDay, formatWhen } from '@/lib/plan-times';
import { isVotingOpen, lastTime, type Plan } from '@/lib/plans';
import { useSession } from '@/lib/session';

/** Hangout Planner: what's on, what still needs deciding, and what's been. */
export default function PlansScreen() {
  const { session, group } = useSession();
  const { people, plans, error, reload } = usePlans(group?.id);

  const now = new Date();
  const me = session?.user.id ?? '';
  const memberCount = people?.filter((person) => person.active).length ?? 0;
  const ahead = (plans ?? []).filter((plan) => lastTime(plan) > now).sort((a, b) => lastTime(a).getTime() - lastTime(b).getTime());
  const confirmed = ahead.filter((plan) => plan.confirmedTime);
  const deciding = ahead.filter((plan) => !plan.confirmedTime);
  const past = (plans ?? []).filter((plan) => plan.confirmedTime && lastTime(plan) <= now);

  function decidingStatus(plan: Plan): string {
    const count = `${plan.answered.length} of ${memberCount} answered`;
    if (!isVotingOpen(plan, now)) return `Voting closed · ${count}`;
    return plan.answered.includes(me) ? count : `Needs your answer · ${count}`;
  }

  return (
    <Screen title="Plans" subtitle="Kill the “when are you free?” loop.">
      <Button title="Make a plan" onPress={() => router.push('/new-plan')} color={group?.color} />
      <ErrorText>{error}</ErrorText>
      {plans ? (
        <>
          {confirmed.length > 0 ? (
            <Card title="Coming up">
              {confirmed.map((plan) => (
                <PlanRow key={plan.id} plan={plan} detail={whenAndWhere(plan)} />
              ))}
            </Card>
          ) : null}
          {deciding.length > 0 ? (
            <Card title="Still deciding">
              {deciding.map((plan) => (
                <PlanRow key={plan.id} plan={plan} detail={decidingStatus(plan)} />
              ))}
            </Card>
          ) : null}
          {ahead.length === 0 ? (
            <Card title="Nothing planned yet">
              <ThemedText type="small" themeColor="textSecondary">
                Offer a few times, let everyone tick what works, then confirm the best one.
              </ThemedText>
            </Card>
          ) : null}
          {past.length > 0 ? (
            <Card title="Been and gone">
              {past.map((plan) => (
                <PlanRow key={plan.id} plan={plan} detail={formatDay(lastTime(plan))} />
              ))}
            </Card>
          ) : null}
        </>
      ) : error ? (
        <Button title="Try again" variant="secondary" onPress={reload} />
      ) : (
        <ThemedText themeColor="textSecondary">Loading…</ThemedText>
      )}
    </Screen>
  );
}

function whenAndWhere(plan: Plan): string {
  return formatWhen(lastTime(plan)) + (plan.confirmedPlace ? ` · ${plan.confirmedPlace.place}` : '');
}

function PlanRow({ plan, detail }: { plan: Plan; detail: string }) {
  return (
    <Link href={{ pathname: '/plan', params: { id: plan.id } }} asChild>
      <Pressable accessibilityRole="link">
        {/* Link drops its child's style function, so the layout sits inside it. */}
        <View style={styles.row}>
          <ThemedText>{plan.title} ›</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {detail}
          </ThemedText>
        </View>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 44, justifyContent: 'center' },
});
