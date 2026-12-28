import { Link, router, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, Choice, ErrorText } from '@/components/form';
import { GroupBadge } from '@/components/group-identity';
import { Polls } from '@/components/polls';
import { Card, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { WhosAround } from '@/components/whos-around';
import { Spacing } from '@/constants/theme';
import { useAnswer } from '@/hooks/use-answer';
import { useGroupData } from '@/hooks/use-group-data';
import { useMoney } from '@/hooks/use-money';
import { useNudges } from '@/hooks/use-nudges';
import { usePlans } from '@/hooks/use-plans';
import { recentActivity, type Activity } from '@/lib/activity';
import { loadRecentComments } from '@/lib/comments';
import { formatInr } from '@/lib/money';
import { askingMeToPay } from '@/lib/nudges';
import { formatWhen } from '@/lib/plan-times';
import { isVotingOpen, lastTime, type Plan } from '@/lib/plans';
import { loadRecentPhotos } from '@/lib/photos';
import { useSession } from '@/lib/session';
import { loadRecentPosts } from '@/lib/spaces';

const ACTIVITY_SHOWN = 4;

/** Home is "what's happening with my friends": what needs me, the next plan, and what they did lately. */
export default function HomeScreen() {
  const { session, profile, group } = useSession();
  const { money, error: moneyError, reload: reloadMoney } = useMoney(group?.id);
  const { plans, error: plansError, reload: reloadPlans } = usePlans(group?.id);
  const { nudges, error: nudgesError, reload: reloadNudges } = useNudges(group?.id);
  const { data: comments, error: commentsError, reload: reloadComments } = useGroupData(group?.id, loadRecentComments);
  const { data: photos, error: photosError, reload: reloadPhotos } = useGroupData(group?.id, loadRecentPhotos);
  const { data: posts, error: postsError, reload: reloadPosts } = useGroupData(group?.id, loadRecentPosts);

  const now = new Date();
  const me = session?.user.id ?? '';
  const error = moneyError ?? plansError ?? nudgesError ?? commentsError ?? postsError ?? photosError;
  const loaded = money && plans && nudges && comments && posts && photos;
  const names = new Map(money?.people.map((person) => [person.userId, person.name]));
  const net = money?.balances.find((balance) => balance.userId === me)?.netPaise ?? 0;
  const nameOf = (userId: string) => names.get(userId) ?? 'Someone';
  const nudgerOf = (plan: Plan) => {
    const nudge = nudges?.find((candidate) => candidate.planId === plan.id && candidate.to === me);
    return nudge ? nameOf(nudge.from) : null;
  };
  // Plans someone is waiting on come first.
  const [answerNow, ...answerLater] = (plans ?? [])
    .filter((plan) => isVotingOpen(plan, now) && !plan.answered.includes(me))
    .sort((a, b) => Number(!!nudgerOf(b)) - Number(!!nudgerOf(a)));
  const askers = net < 0 ? askingMeToPay(nudges ?? [], money?.settlements ?? [], me).map(nameOf) : [];
  const [next] = (plans ?? [])
    .filter((plan) => plan.confirmedTime && lastTime(plan) > now)
    .sort((a, b) => lastTime(a).getTime() - lastTime(b).getTime());
  const activity =
    loaded
      ? recentActivity({
          plans,
          expenses: money.expenses,
          settlements: money.settlements,
          me,
          comments,
          posts,
          photos,
          nameOf,
          now,
          limit: ACTIVITY_SHOWN,
        })
      : [];

  function reload() {
    reloadMoney();
    reloadPlans();
    reloadNudges();
    reloadComments();
    reloadPosts();
    reloadPhotos();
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
      {!error && !loaded ? <ThemedText themeColor="textSecondary">Loading…</ThemedText> : null}

      <WhosAround />
      <Polls onlyWaiting />

      {answerNow ? (
        <QuickAnswer key={answerNow.id} plan={answerNow} nudger={nudgerOf(answerNow)} me={me} onSaved={reloadPlans} />
      ) : null}

      {answerLater.length > 0 || net !== 0 ? (
        <Card title="Needs a look">
          {answerLater.map((plan) => (
            <RowLink key={plan.id} href={{ pathname: '/plan', params: { id: plan.id } }}>
              <ThemedText>When works for {plan.title}? ›</ThemedText>
              <NudgedBy name={nudgerOf(plan)} />
            </RowLink>
          ))}
          {net !== 0 ? (
            <RowLink href="/money">
              <ThemedText>{net < 0 ? `You owe ${formatInr(-net)}` : `You're owed ${formatInr(net)}`} ›</ThemedText>
              {askers.length > 0 ? <NudgedBy name={askers.join(' and ')} /> : null}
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
            <RowLink key={item.key} href={activityHref(item)}>
              <ThemedText type="small" numberOfLines={2}>
                {item.text} ›
              </ThemedText>
            </RowLink>
          ))}
        </Card>
      ) : null}

      {loaded && !answerNow && net === 0 && !next && activity.length === 0 ? (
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
function QuickAnswer({ plan, nudger, me, onSaved }: { plan: Plan; nudger: string | null; me: string; onSaved: () => void }) {
  const { group } = useSession();
  const { picked, toggle, save, busy, error, noTimes, buttonTitle } = useAnswer(plan, me, onSaved);
  const choice = (id: string, label: string) => (
    <Choice key={id} role="checkbox" label={label} selected={picked.includes(id)} onPress={() => toggle(id)} />
  );

  return (
    <Card title={`When works for ${plan.title}?`}>
      <NudgedBy name={nudger} />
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

function NudgedBy({ name }: { name: string | null }) {
  if (!name) return null;
  return (
    <ThemedText type="small" themeColor="textSecondary">
      👋 {name} nudged you
    </ThemedText>
  );
}

function activityHref({ target }: Activity): Href {
  if (!target) return '/money';
  return { pathname: `/${target.kind}`, params: { id: target.id } };
}

function RowLink({ href, children }: { href: Href; children: ReactNode }) {
  return (
    <Link href={href} asChild>
      <Pressable accessibilityRole="link">
        {/* Link drops its child's style function, so the layout sits inside it. */}
        <View style={styles.row}>{children}</View>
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
