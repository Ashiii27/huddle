import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AddPhoto } from '@/components/add-photo';
import { ErrorText } from '@/components/form';
import { Card } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useGroupData } from '@/hooks/use-group-data';
import { loadPhotos, timeLeft } from '@/lib/photos';
import { useSession } from '@/lib/session';

/** The last 24 hours in photos, and a way to add one. */
export function PhotosCard() {
  const { session, group } = useSession();
  const { data, error: loadError, reload } = useGroupData(group?.id, loadPhotos);
  if (!group || !session) return null;

  const me = session.user.id;
  const names = new Map(data?.people.map((person) => [person.userId, person.name]));
  const nameOf = (userId: string) => (userId === me ? 'You' : (names.get(userId) ?? 'Someone'));

  return (
    <Card title="Today in photos">
      <ErrorText>{loadError}</ErrorText>
      {data && data.photos.length === 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          Photos you share here disappear after 24 hours, unless you keep them.
        </ThemedText>
      ) : null}
      {data && data.photos.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
          {data.photos.map((photo) => (
            <Link key={photo.id} href={{ pathname: '/photo', params: { id: photo.id } }} asChild>
              <Pressable
                accessibilityRole="link"
                accessibilityLabel={`Photo from ${nameOf(photo.author)}${photo.caption ? `: ${photo.caption}` : ''}`}
                style={({ pressed }) => pressed && styles.pressed}>
                <Image source={photo.source} style={styles.thumbnail} contentFit="cover" />
                <ThemedText type="small" numberOfLines={1} style={styles.name}>
                  {nameOf(photo.author)}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {timeLeft(photo.expiresAt, new Date())}
                </ThemedText>
              </Pressable>
            </Link>
          ))}
        </ScrollView>
      ) : null}
      <AddPhoto onShared={reload} />
      <Link href="/memories" asChild>
        <Pressable accessibilityRole="link">
          <View style={styles.link}>
            <ThemedText type="small" themeColor="textSecondary">
              Memory Wall ›
            </ThemedText>
          </View>
        </Pressable>
      </Link>
    </Card>
  );
}

const styles = StyleSheet.create({
  strip: { gap: Spacing.two },
  thumbnail: { width: 112, height: 112, borderRadius: Spacing.two },
  name: { maxWidth: 112 },
  link: { minHeight: 44, justifyContent: 'center' },
  pressed: { opacity: 0.7 },
});
