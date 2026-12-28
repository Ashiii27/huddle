import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button, ErrorText, TextField } from '@/components/form';
import { Card } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useAction } from '@/hooks/use-action';
import { useGroupData } from '@/hooks/use-group-data';
import { pickPhoto, shrinkPhoto, takePhoto } from '@/lib/photo-files';
import { loadPhotos, MAX_CAPTION, sharePhoto, timeLeft } from '@/lib/photos';
import { useSession } from '@/lib/session';

/** The last 24 hours in photos, and a way to add one. */
export function PhotosCard() {
  const { session, group } = useSession();
  const { data, error: loadError, reload } = useGroupData(group?.id, loadPhotos);
  const { run, busy, error } = useAction(reload);
  const [draft, setDraft] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  if (!group || !session) return null;

  const me = session.user.id;
  const names = new Map(data?.people.map((person) => [person.userId, person.name]));
  const nameOf = (userId: string) => (userId === me ? 'You' : (names.get(userId) ?? 'Someone'));

  function choose(open: () => Promise<string | null>) {
    run(async () => {
      const uri = await open();
      if (uri) setDraft(await shrinkPhoto(uri));
    });
  }

  function share(uri: string) {
    run(async () => {
      await sharePhoto({ groupId: group!.id, me, uri, caption });
      close();
    });
  }

  function close() {
    setDraft(null);
    setCaption('');
  }

  return (
    <Card title="Today in photos">
      <ErrorText>{loadError}</ErrorText>
      {data && data.photos.length === 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          Photos you share here disappear after 24 hours.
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
                <Image source={photo.url} style={styles.thumbnail} contentFit="cover" />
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
      {draft ? (
        <>
          <Image source={draft} style={styles.preview} contentFit="contain" accessibilityLabel="The photo you chose" />
          <TextField label="Caption (optional)" value={caption} onChangeText={setCaption} placeholder="Guess where" maxLength={MAX_CAPTION} />
          <Button title="Share for 24 hours" onPress={() => share(draft)} busy={busy} color={group.color} />
          <Button title="Never mind" variant="secondary" onPress={close} disabled={busy} />
        </>
      ) : (
        <View style={styles.actions}>
          <Button title="Add a photo" variant="secondary" onPress={() => choose(pickPhoto)} busy={busy} />
          {/* A phone's browser offers the camera by itself. */}
          {Platform.OS === 'web' ? null : <Button title="Take a photo" variant="secondary" onPress={() => choose(takePhoto)} disabled={busy} />}
        </View>
      )}
      <ErrorText>{error}</ErrorText>
    </Card>
  );
}

const styles = StyleSheet.create({
  strip: { gap: Spacing.two },
  thumbnail: { width: 112, height: 112, borderRadius: Spacing.two },
  name: { maxWidth: 112 },
  preview: { width: '100%', height: 280, borderRadius: Spacing.two },
  actions: { gap: Spacing.two },
  pressed: { opacity: 0.7 },
});
