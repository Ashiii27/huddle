import { Link } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { GroupBanner } from '@/components/group-banner';
import { PhotosCard } from '@/components/photos-card';
import { Polls } from '@/components/polls';
import { Screen } from '@/components/screen';
import { SpacesCard } from '@/components/spaces-card';
import { WhosAround } from '@/components/whos-around';
import { useSession } from '@/lib/session';

/** The group's own place: who's around and how everyone is. Members and settings sit one tap in. */
export default function HangoutScreen() {
  const { group } = useSession();
  if (!group) return null;

  return (
    <Screen title="Hangout">
      <Link href="/group" asChild>
        <Pressable accessibilityRole="link" style={({ pressed }) => pressed && styles.pressed}>
          <GroupBanner group={group} hint="Members, invites and settings ›" />
        </Pressable>
      </Link>
      <WhosAround withMoods />
      <PhotosCard />
      <SpacesCard />
      <Polls />
    </Screen>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.7 },
});
