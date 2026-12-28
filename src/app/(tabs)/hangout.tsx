import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { GroupBadge } from '@/components/group-identity';
import { Polls } from '@/components/polls';
import { Screen } from '@/components/screen';
import { SpacesCard } from '@/components/spaces-card';
import { ThemedText } from '@/components/themed-text';
import { WhosAround } from '@/components/whos-around';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/lib/session';

/** The group's own place: who's around and how everyone is. Members and settings sit one tap in. */
export default function HangoutScreen() {
  const { group } = useSession();
  if (!group) return null;

  return (
    <Screen title="Hangout">
      <Link href="/group" asChild>
        <Pressable accessibilityRole="link" style={({ pressed }) => pressed && styles.pressed}>
          <View style={styles.identity}>
            <GroupBadge emoji={group.emoji} color={group.color} size={64} />
            <View style={styles.grow}>
              <ThemedText type="smallBold" style={styles.groupName}>
                {group.name}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Members, invites and settings ›
              </ThemedText>
            </View>
          </View>
        </Pressable>
      </Link>
      <WhosAround withMoods />
      <SpacesCard />
      <Polls />
    </Screen>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  grow: { flex: 1 },
  groupName: { fontSize: 18, lineHeight: 24 },
  pressed: { opacity: 0.7 },
});
