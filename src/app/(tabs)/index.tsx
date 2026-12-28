import { Image } from 'expo-image';
import { Link, router, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button, ErrorText } from '@/components/form';
import { GroupBadge } from '@/components/group-identity';
import { Loading } from '@/components/loading';
import { Pile, type Slip } from '@/components/pile';
import { PlanSlip } from '@/components/plan-slip';
import { PollSlip } from '@/components/polls';
import { RowLink } from '@/components/row-link';
import { Card, Columns, Screen, Section, Tear, useIsDesktop } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { WhosAround } from '@/components/whos-around';
import { MaxContentWidth, PaperPadding, Radius, Spacing } from '@/constants/theme';
import { useGroupData } from '@/hooks/use-group-data';
import { useMoney } from '@/hooks/use-money';
import { useNudges } from '@/hooks/use-nudges';
import { usePlans } from '@/hooks/use-plans';
import { useTheme } from '@/hooks/use-theme';
import { recentActivity, type Activity } from '@/lib/activity';
import { loadRecentComments } from '@/lib/comments';
import { formatInr, simplifyDebts, type Payment } from '@/lib/money';
import { needsMe, type Need } from '@/lib/needs-me';
import { askingMeToPay } from '@/lib/nudges';
import type { Person } from '@/lib/people';
import { loadPhotos, loadRecentPhotos, timeLeft, type Photo } from '@/lib/photos';
import { formatTime } from '@/lib/plan-times';
import { lastTime, type Plan } from '@/lib/plans';
import { loadGroupPolls } from '@/lib/polls';
import { useSession } from '@/lib/session';
import { loadRecentPosts } from '@/lib/spaces';

const ACTIVITY_SHOWN = 4;
const PHOTOS_SHOWN = 2;

/** Home is "what's happening with my friends": what needs me, who's around, the next plan, and what they did lately. */
export default function HomeScreen() {
  const { session, group } = useSession();
  const { money, error: moneyError, reload: reloadMoney } = useMoney(group?.id);
  const { plans, error: plansError, reload: reloadPlans } = usePlans(group?.id);
  const { nudges, error: nudgesError, reload: reloadNudges } = useNudges(group?.id);
  const { data: polls, error: pollsError, reload: reloadPolls } = useGroupData(group?.id, loadGroupPolls);
  const { data: comments, error: commentsError, reload: reloadComments } = useGroupData(group?.id, loadRecentComments);
  const { data: photos, error: photosError, reload: reloadPhotos } = useGroupData(group?.id, loadRecentPhotos);
  const { data: today, error: todayError, reload: reloadToday } = useGroupData(group?.id, loadPhotos);
  const { data: posts, error: postsError, reload: reloadPosts } = useGroupData(group?.id, loadRecentPosts);
  const [votedHere, setVotedHere] = useState<string[]>([]);
  const [answered, setAnswered] = useState<string | null>(null);
  const desktop = useIsDesktop();

  if (!group) return null;

  const now = new Date();
  const me = session?.user.id ?? '';
  const pileError = moneyError ?? plansError ?? nudgesError ?? pollsError;
  const error = pileError ?? commentsError ?? postsError ?? photosError ?? todayError;
  const people = money?.people ?? [];
  const nameOf = (userId: string) => people.find((person) => person.userId === userId)?.name ?? 'Someone';
  const net = money?.balances.find((balance) => balance.userId === me)?.netPaise ?? 0;

  function reload() {
    reloadMoney();
    reloadPlans();
    reloadNudges();
    reloadPolls();
    reloadComments();
    reloadPosts();
    reloadPhotos();
    reloadToday();
  }

  const badge = (
    <Link href="/group" asChild>
      <Pressable accessibilityRole="link" accessibilityLabel="Members, invites and settings">
        <View style={styles.badge}>
          <GroupBadge emoji={group.emoji} color={group.color} />
          <ThemedText type="smallBold">Group</ThemedText>
        </View>
      </Pressable>
    </Link>
  );
  const actions = (
    <View style={styles.actions}>
      <View style={styles.action}>
        <Button title="Add expense" icon="receipt_long" variant="secondary" onPress={() => router.push('/add-expense')} />
      </View>
      <View style={styles.action}>
        <Button title="Make a plan" icon="edit_calendar" variant="secondary" onPress={() => router.push('/new-plan')} />
      </View>
    </View>
  );

  // The pile only waits for what could be in it. The rest of the page fills in as it arrives.
  const needs =
    money && plans && nudges && polls
      ? needsMe({
          plans,
          polls: polls.polls,
          payments: simplifyDebts(money.balances).filter((payment) => payment.from === me),
          nudges,
          askers: askingMeToPay(nudges, money.settlements, me),
          votedHere,
          me,
          now,
        })
      : null;
  const next = (plans ?? [])
    .filter((plan) => plan.confirmedTime && lastTime(plan) > now)
    .sort((a, b) => lastTime(a).getTime() - lastTime(b).getTime())
    .at(0);
  const prints = (today?.photos ?? []).filter((photo) => photo.source).slice(0, PHOTOS_SHOWN);
  const activity =
    money && plans && comments && posts && photos
      ? recentActivity({
          plans,
          expenses: money.expenses,
          settlements: money.settlements,
          me,
          comments,
          posts,
          // The ones on show don't need mentioning as well.
          photos: photos.filter((photo) => !prints.some((print) => print.id === photo.id)),
          nameOf,
          now,
          limit: ACTIVITY_SHOWN,
        })
      : [];

  const faces = (ids: string[]) => people.filter((person) => ids.includes(person.userId));

  function slipFor(need: Need): Slip {
    if (need.kind === 'plan') {
      const { plan, nudger, key } = need;
      const asker = nudger ?? plan.createdBy;
      return {
        key,
        paper: 'white',
        from: faces([asker]),
        why: `${asker === me ? 'You' : nameOf(asker)} ${nudger ? 'nudged you' : 'suggested this'}`,
        chased: nudger !== null,
        title: `When works for ${plan.title}?`,
        more: { label: 'See the plan', href: { pathname: '/plan', params: { id: plan.id } } },
        front: (
          <PlanSlip
            plan={plan}
            people={people}
            me={me}
            onSaved={() => {
              setAnswered(key);
              reloadPlans();
            }}
          />
        ),
      };
    }
    if (need.kind === 'poll') {
      const { poll, key } = need;
      return {
        key,
        paper: 'yellow',
        from: faces([poll.createdBy]),
        why: `${poll.createdBy === me ? 'You' : nameOf(poll.createdBy)} asked`,
        title: poll.question,
        front: <PollSlip poll={poll} people={people} onChanged={reloadPolls} onVoted={() => setVotedHere((current) => [...current, poll.id])} asker={false} />,
      };
    }
    const payees = need.payments.map((payment) => nameOf(payment.to));
    return {
      key: need.key,
      paper: 'pink',
      from: faces(need.payments.map((payment) => payment.to)),
      why: need.askers.length > 0 ? `${listNames(need.askers.map(nameOf))} nudged you` : 'Time to settle up',
      chased: need.askers.length > 0,
      title: `You owe ${payees.length > 2 ? `${payees.length} people` : listNames(payees)}`,
      amount: formatInr(-net),
      opens: '/money',
      front: <OweSlip payments={need.payments} people={people} />,
    };
  }

  return (
    <Screen title={group.name} subtitle={group.motto ?? undefined} action={badge} maxWidth={desktop ? 1180 : MaxContentWidth}>
      <ErrorText>{error}</ErrorText>
      {error ? <Button title="Try again" icon="refresh" variant="secondary" onPress={reload} /> : null}
      <Columns>
        {[
          <View key="needs" style={styles.stack}>
            {!needs && !pileError ? <Loading /> : null}
            {needs && needs.length > 0 ? <Pile slips={needs.map(slipFor)} done={answered} onOpen={router.push} /> : null}
            {needs && needs.length === 0 ? <AllClear alone={people.filter((person) => person.active).length < 2} /> : null}
            {net > 0 ? (
              <RowLink href="/money" label={`You're owed ${formatInr(net)}`} end={<ThemedText type="figure">{formatInr(net)}</ThemedText>}>
                <ThemedText>You&apos;re owed</ThemedText>
              </RowLink>
            ) : null}
            {actions}
          </View>,
          <View key="around" style={styles.stack}>
            <WhosAround />
            {next ? <NextPlan plan={next} /> : null}
          </View>,
          <View key="lately" style={styles.stack}>
            {prints.length > 0 ? <TodaysPhotos photos={prints} nameOf={(id) => (id === me ? 'You' : nameOf(id))} now={now} /> : null}
            {activity.length > 0 ? (
              <Section title="Lately">
                <View>
                  {activity.map((item) => (
                    <RowLink key={item.key} href={activityHref(item)} label={item.text} arrow={false} lead={<Avatar person={people.find((person) => person.userId === item.who)} size={30} />}>
                      <ThemedText type="small" numberOfLines={2}>
                        <ThemedText type="smallBold">{nameOf(item.who)}</ThemedText>
                        {item.text.slice(nameOf(item.who).length)}
                      </ThemedText>
                    </RowLink>
                  ))}
                </View>
              </Section>
            ) : null}
          </View>,
        ]}
      </Columns>
    </Screen>
  );
}

/** "Dev", "Dev and Asha", or "Dev, Asha and Ravi". */
function listNames(names: string[]): string {
  return names.length < 2 ? (names[0] ?? 'someone') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** What you owe, when that's the most urgent thing. Paying happens in Money. */
function OweSlip({ payments, people }: { payments: Payment[]; people: Person[] }) {
  return (
    <>
      {payments.map((payment) => {
        const payee = people.find((person) => person.userId === payment.to);
        return (
          <View key={payment.to}>
            <View style={styles.row}>
              <Avatar person={payee} size={28} />
              <ThemedText type="strong">You owe {payee?.name ?? 'someone'}</ThemedText>
            </View>
            <ThemedText type="amount" adjustsFontSizeToFit numberOfLines={1}>
              {formatInr(payment.amountPaise)}
            </ThemedText>
          </View>
        );
      })}
      <Tear />
      <Button title="Settle up" onPress={() => router.push('/money')} />
    </>
  );
}

/** Nothing in the pile. A brand new group has nobody to hear from yet, so it's about inviting them. */
function AllClear({ alone }: { alone: boolean }) {
  if (!alone) return <ThemedText themeColor="textSecondary">Nothing needs you right now.</ThemedText>;
  return (
    <Card>
      <ThemedText type="headline" accessibilityRole="header">
        It&apos;s just you so far
      </ThemedText>
      <ThemedText>Plans, bills and photos all start once a friend is here.</ThemedText>
      <Tear />
      <Button title="Invite friends" icon="person_add" onPress={() => router.push('/group')} />
    </Card>
  );
}

/** The next confirmed plan, as a ticket: the date on the stub, the rest beside it. */
function NextPlan({ plan }: { plan: Plan }) {
  const theme = useTheme();
  const when = lastTime(plan);
  const place = plan.confirmedPlace?.place;
  const detail = [formatTime(when), place].filter(Boolean).join(' · ');
  return (
    <Section title="Next plan">
      <Card>
        <RowLink
          href={{ pathname: '/plan', params: { id: plan.id } }}
          label={`${plan.title}, ${when.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}, ${detail}`}
          lead={
            <View style={[styles.stub, { backgroundColor: theme.spot }]}>
              <ThemedText type="smallBold" themeColor="onSpot">
                {when.toLocaleDateString('en-IN', { weekday: 'short' })}
              </ThemedText>
              <ThemedText type="title" themeColor="onSpot" style={styles.day}>
                {when.getDate()}
              </ThemedText>
              <ThemedText type="smallBold" themeColor="onSpot">
                {when.toLocaleDateString('en-IN', { month: 'short' })}
              </ThemedText>
            </View>
          }>
          <ThemedText type="strong">{plan.title}</ThemedText>
          <ThemedText type="small">{detail}</ThemedText>
        </RowLink>
      </Card>
    </Section>
  );
}

/** The newest photos from the last 24 hours, as prints. */
function TodaysPhotos({ photos, nameOf, now }: { photos: Photo[]; nameOf: (userId: string) => string; now: Date }) {
  const theme = useTheme();
  return (
    <Section title="Today in photos">
      <View style={styles.prints}>
        {photos.map((photo, index) => (
          <Link key={photo.id} href={{ pathname: '/photo', params: { id: photo.id } }} asChild>
            <Pressable accessibilityRole="link" accessibilityLabel={`Photo from ${nameOf(photo.author)}${photo.caption ? `: ${photo.caption}` : ''}`} style={styles.printSpace}>
              <View style={[styles.print, { boxShadow: theme.shadow, transform: [{ rotate: index % 2 === 0 ? '-1.5deg' : '1.3deg' }] }]}>
                <Image source={photo.source} style={styles.picture} contentFit="cover" />
                <ThemedText type="smallBold" style={styles.printText}>
                  {nameOf(photo.author)}
                </ThemedText>
                <ThemedText type="small" numberOfLines={2} style={styles.printText}>
                  {photo.caption ?? timeLeft(photo.expiresAt, now)}
                </ThemedText>
              </View>
            </Pressable>
          </Link>
        ))}
      </View>
    </Section>
  );
}

function activityHref({ target }: Activity): Href {
  if (!target) return '/money';
  return { pathname: `/${target.kind}`, params: { id: target.id } };
}

const styles = StyleSheet.create({
  stack: { gap: Spacing.three },
  badge: { alignItems: 'center', minWidth: 48 },
  actions: { flexDirection: 'row', gap: Spacing.two },
  action: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  // The torn-off end of the ticket, right up to the edges of the paper.
  stub: { width: 72, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch', margin: -PaperPadding, marginRight: Spacing.one, paddingVertical: PaperPadding, borderTopLeftRadius: Radius.paper, borderBottomLeftRadius: Radius.paper },
  day: { lineHeight: 34 },
  prints: { flexDirection: 'row', gap: Spacing.three, paddingTop: Spacing.one },
  // Half the width each, so a single photo doesn't take over the page.
  printSpace: { width: '48%' },
  // A photo print is white in the dark too. That's how it stays a photo.
  print: { backgroundColor: '#FFFFFF', padding: 7, paddingBottom: Spacing.two },
  picture: { width: '100%', aspectRatio: 1, marginBottom: Spacing.one },
  printText: { color: '#1B2024' },
});
