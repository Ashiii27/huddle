import { ScrollView, StyleSheet, View } from 'react-native';

import { AddPhoto } from '@/components/add-photo';
import { ErrorText } from '@/components/form';
import { Icon } from '@/components/icon';
import { Print } from '@/components/print';
import { RowLink } from '@/components/row-link';
import { Section } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useGroupData } from '@/hooks/use-group-data';
import { loadPhotos } from '@/lib/photos';
import { useSession } from '@/lib/session';

/** The last 24 hours in photos, a way to add one, and the way to the Memory Wall. */
export function PhotosCard() {
  const { session, group } = useSession();
  const { data, error: loadError, reload } = useGroupData(group?.id, loadPhotos);
  if (!group || !session) return null;

  const me = session.user.id;
  const names = new Map(data?.people.map((person) => [person.userId, person.name]));
  const nameOf = (userId: string) => (userId === me ? 'You' : (names.get(userId) ?? 'Someone'));
  const now = new Date();

  return (
    <Section title="Today in photos">
      <ErrorText>{loadError}</ErrorText>
      {data && data.photos.length === 0 ? (
        <ThemedText themeColor="textSecondary">Nothing yet. A photo you share here is gone after 24 hours, unless you keep it.</ThemedText>
      ) : null}
      {data && data.photos.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip} contentContainerStyle={styles.inside}>
          {data.photos.map((photo, index) => (
            <View key={photo.id} style={styles.print}>
              <Print photo={photo} nameOf={nameOf} now={now} index={index} />
            </View>
          ))}
        </ScrollView>
      ) : null}
      <AddPhoto onShared={reload} />
      <RowLink href="/memories" label="Memory Wall. The photos you've all kept" lead={<Icon name="photo_library" />}>
        <ThemedText type="strong">Memory Wall</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          The photos you&apos;ve all kept
        </ThemedText>
      </RowLink>
    </Section>
  );
}

const styles = StyleSheet.create({
  // Runs off both edges of the phone, so it's clear there's more to see.
  strip: { marginHorizontal: -Spacing.three },
  // Room for the tilted corners and the shadow, which a scrolling row would cut off.
  inside: { paddingHorizontal: Spacing.three + Spacing.one, paddingVertical: Spacing.two, gap: Spacing.three },
  print: { width: 148 },
});
