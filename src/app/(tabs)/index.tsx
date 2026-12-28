import { Link, router, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, Choice, ErrorText } from '@/components/form';
import { GroupBadge } from '@/components/group-identity';
import { Card, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useAnswer } from '@/hooks/use-answer';
import { useMoney } from '@/hooks/use-money';
import { usePlans } from '@/hooks/use-plans';
import { recentActivity } from '@/lib/activity';
import { formatInr } from '@/lib/money';
import { formatWhen } from '@/lib/plan-times';
import { isVotingOpen, lastTime, type Plan } from '@/lib/plans';
import { useSession } from '@/lib/session';

const ACTIVITY_SHOWN = 4;

/** Home is "what's happening with my friends": what needs me, the next plan, and what they did lately. */
export default function HomeScreen() {
  const { session, profile, group } = useSession();
  const { money, error: moneyError, reload: reloadMoney } = useMoney(group?.id);
  const { plans, error: plansError, reload: reloadPlans } = usePlans(group?.id);

  const now = new Date();
  const me = session?.user.id ?? '';
  const error = moneyError ?? plansError;
  const names = new Map(money?.people.map((person) => [person.userId, person.name]));
  const net = money?.balances.find((balance) => balance.userId === me)?.netPaise ?? 0;
  const [answerNow, ...answerLater] = (plans ?? []).filter((plan) => isVotingOpen(plan, now) && !plan.answered.includes(me));
  const [next] = (plans ?? [])
    .filter((plan) => plan.confirmedTime && lastTime(plan) > now)
    .sort((a, b) => lastTime(a).getTime() - lastTime(b).getTime());
  const activity =
    money && plans
      ? recentActivity({
          plans,
          expenses: money.expenses,
          settlements: money.settlements,
          me,
          nameOf: (userId) => names.get(userId) ?? 'Someone',
          now,
          limit: ACTIVITY_SHOWN,
        })
      : [];

  function reload() {
    reloadMoney();
    reloadPlans();
  }

  return (
    <Screen title={`Hi, ${profile?.name ?? 'there'}`}>
      {group ? (
        <Link href="/group" asChild>
          <Pressable accessibilityRole="link" style={({ pressed }) => pressed && styles.pressed}>
            <View style={styles.identity}>
              <GroupBadge emoji={group.emoji} color={group.color} />
              <ThemedText type="smallBold" style={styles.groupName}>
                {group.name}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Members and invites ›
              </ThemedText>
            </View>
          </Pressable>
        </Link>
      ) : null}

      <View style={styles.actions}>
        <View style={styles.action}>
          <Button title="Add expense" onPress={() => router.push('/add-expense')} color={group?.color} />
        </View>
        <View style={styles.action}>
          <Button title="Make a plan" variant="secondary" onPress={() => router.push('/new-plan')} />
        </View>
      </View>

      <ErrorText>{error}</ErrorText>
      {error ? <Button title="Try again" variant="secondary" onPress={reload} /> : null}
      {!error && (!money || !plans) ? <ThemedText themeColor="textSecondary">Loading…</ThemedText> : null}

      {answerNow ? <QuickAnswer key={answerNow.id} plan={answerNow} me={me} onSaved={reloadPlans} /> : null}

      {answerLater.length > 0 || net !== 0 ? (
        <Card title="Needs a look">
          {answerLater.map((plan) => (
            <RowLink key={plan.id} href={{ pathname: '/plan', params: { id: plan.id } }}>
              <ThemedText>When works for {plan.title}? ›</ThemedText>
            </RowLink>
          ))}
          {net !== 0 ? (
            <RowLink href="/money">
              <ThemedText>{net < 0 ? `You owe ${formatInr(-net)}` : `You're owed ${formatInr(net)}`} ›</ThemedText>
            </RowLink>
          ) : null}
        </Card>
      ) : null}

      {next ? (
        <Card title="Next plan">
          <RowLink href={{ pathname: '/plan', params: { id: next.id } }}>
            <ThemedText>{next.title} ›</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {formatWhen(lastTime(next))}
              {next.confirmedPlace ? ` · ${next.confirmedPlace.place}` : ''}
            </ThemedText>
          </RowLink>
        </Card>
      ) : null}

      {activity.length > 0 ? (
        <Card title="Lately">
          {activity.map((item) => (
            <RowLink key={item.key} href={item.planId ? { pathname: '/plan', params: { id: item.planId } } : '/money'}>
              <ThemedText type="small">{item.text} ›</ThemedText>
            </RowLink>
          ))}
        </Card>
      ) : null}

      {money && plans && !answerNow && net === 0 && !next && activity.length === 0 ? (
        <Card title="All quiet">
          <ThemedText type="small" themeColor="textSecondary">
            You&apos;re settled up and nothing is planned. Suggest something?
          </ThemedText>
        </Card>
      ) : null}
    </Screen>
  );
}

/** Answer a plan without leaving Home: tick what works, then send. */
function QuickAnswer({ plan, me, onSaved }: { plan: Plan; me: string; onSaved: () => void }) {
  const { group } = useSession();
  const { picked, toggle, save, busy, error, noTimes, buttonTitle } = useAnswer(plan, me, onSaved);
  const choice = (id: string, label: string) => (
    <Choice key={id} role="checkbox" label={label} selected={picked.includes(id)} onPress={() => toggle(id)} />
  );

  return (
    <Card title={`When works for ${plan.title}?`}>
      <View style={styles.wrap}>{plan.times.map((time) => choice(time.id, formatWhen(time.startsAt)))}</View>
      {plan.places.length > 0 ? (
        <>
          <ThemedText type="small" themeColor="textSecondary">
            Where would you go?
          </ThemedText>
          <View style={styles.wrap}>{plan.places.map((place) => choice(place.id, place.place))}</View>
        </>
      ) : null}
      <ErrorText>{error}</ErrorText>
      {/* Quiet until a time is ticked, so "none of these" isn't tapped by mistake. */}
      <Button title={buttonTitle} variant={noTimes ? 'secondary' : 'primary'} onPress={save} busy={busy} color={group?.color} />
      <RowLink href={{ pathname: '/plan', params: { id: plan.id } }}>
        <ThemedText type="small" themeColor="textSecondary">
          See everyone&apos;s answers ›
        </ThemedText>
      </RowLink>
    </Card>
  );
}

function RowLink({ href, children }: { href: Href; children: ReactNode }) {
  return (
    <Link href={href} asChild>
      <Pressable accessibilityRole="link" style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        {children}
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  groupName: { flex: 1, fontSize: 18, lineHeight: 24 },
  actions: { flexDirection: 'row', gap: Spacing.two },
  action: { flex: 1 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  row: { minHeight: 44, justifyContent: 'center' },
  pressed: { opacity: 0.7 },
});
