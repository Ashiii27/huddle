import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';

import { Comments } from '@/components/comments';
import { Button, ErrorText } from '@/components/form';
import { Reactions } from '@/components/reactions';
import { Card, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useAction } from '@/hooks/use-action';
import { useGroupData } from '@/hooks/use-group-data';
import { deletePhoto, keepPhoto, loadPhoto, timeLeft } from '@/lib/photos';
import { formatDay } from '@/lib/plan-times';
import { useSession } from '@/lib/session';

/** One photo, full width, with reactions and comments. All of it disappears together, unless whoever shared it keeps it. */
export default function PhotoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, group, role } = useSession();
  const load = useCallback((groupId: string) => loadPhoto(groupId, id), [id]);
  const { data, error: loadError, reload } = useGroupData(group?.id, load);
  const { run, busy, error } = useAction(reload);
  const [confirming, setConfirming] = useState(false);
  // Square until the file has loaded and we know its shape.
  const [shape, setShape] = useState(1);

  const me = session?.user.id;
  const names = new Map(data?.people.map((person) => [person.userId, person.name]));
  const nameOf = (userId: string) => (userId === me ? 'You' : (names.get(userId) ?? 'Someone'));
  const photo = data?.photo;

  if (!photo) {
    return (
      <Screen title="Photo">
        <ErrorText>{loadError}</ErrorText>
        <ThemedText themeColor="textSecondary">{data ? 'This photo is gone. They last 24 hours unless someone keeps their own.' : loadError ? '' : 'Loading…'}</ThemedText>
      </Screen>
    );
  }

  function remove() {
    if (!confirming) return setConfirming(true);
    run(async () => {
      await deletePhoto(id);
      if (router.canGoBack()) router.back();
      else router.replace('/hangout');
    });
  }

  return (
    <Screen title={nameOf(photo.author)} subtitle={photo.expiresAt ? timeLeft(photo.expiresAt, new Date()) : formatDay(photo.createdAt)}>
      <Card>
        <Image
          source={photo.source}
          style={{ width: '100%', aspectRatio: shape, borderRadius: Spacing.two }}
          contentFit="contain"
          accessibilityLabel={photo.caption ?? `Photo from ${nameOf(photo.author)}`}
          onLoad={({ source }) => source.height > 0 && setShape(source.width / source.height)}
        />
        {photo.caption ? <ThemedText>{photo.caption}</ThemedText> : null}
        <Reactions kind="photo" id={photo.id} reactions={photo.reactions} nameOf={nameOf} onChanged={reload} />
      </Card>
      {photo.author === me && photo.expiresAt ? (
        <Button title="Keep on the Memory Wall" variant="secondary" onPress={() => run(() => keepPhoto(id))} busy={busy} />
      ) : null}
      <Comments kind="photo" id={photo.id} people={data?.people ?? []} nameOf={nameOf} />
      <ErrorText>{error}</ErrorText>
      {role === 'owner' || photo.author === me ? (
        <Button title={confirming ? 'Tap again to delete' : 'Delete photo'} variant="danger" onPress={remove} busy={busy} />
      ) : null}
    </Screen>
  );
}
