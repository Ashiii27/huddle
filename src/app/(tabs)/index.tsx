import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { GroupBadge } from '@/components/group-identity';
import { Card, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useMoney } from '@/hooks/use-money';
import { formatInr } from '@/lib/money';
import { useSession } from '@/lib/session';

/** Home is "what needs me now": pending votes, what I owe, the next plan, friends' moods. */
export default function HomeScreen() {
  const { session, profile, group } = useSession();
  const { money, error } = useMoney(group?.id);
  const net = money?.balances.find((balance) => balance.userId === session?.user.id)?.netPaise ?? 0;

  return (
    <Screen title={`Hi, ${profile?.name ?? 'there'}`} subtitle="Here's what needs you today.">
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
      <Card title="Needs you">
        {error ? (
          <ThemedText type="small" themeColor="danger">{error}</ThemedText>
        ) : !money ? (
          <ThemedText type="small" themeColor="textSecondary">Loading…</ThemedText>
        ) : net === 0 ? (
          <ThemedText type="small" themeColor="textSecondary">Nothing right now. You&apos;re all settled up.</ThemedText>
        ) : (
          <Link href="/money" asChild>
            <Pressable accessibilityRole="link" style={({ pressed }) => pressed && styles.pressed}>
              <ThemedText>
                {net < 0 ? `You owe ${formatInr(-net)}` : `You're owed ${formatInr(net)}`} ›
              </ThemedText>
            </Pressable>
          </Link>
        )}
      </Card>
      <Card title="Next plan">
        <ThemedText type="small" themeColor="textSecondary">Nothing planned yet.</ThemedText>
      </Card>
      <Card title="Friends' moods">
        <ThemedText type="small" themeColor="textSecondary">Coming in Phase 2.</ThemedText>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  groupName: { flex: 1, fontSize: 18, lineHeight: 24 },
  pressed: { opacity: 0.7 },
});
