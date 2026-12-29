import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';

import { Comments } from '@/components/comments';
import { Button, ErrorText } from '@/components/form';
import { Loading } from '@/components/loading';
import { PrintPaper, PrintText } from '@/components/print';
import { Reactions } from '@/components/reactions';
import { Apart, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { WholePicture } from '@/components/whole-picture';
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

  const me = session?.user.id;
  const names = new Map(data?.people.map((person) => [person.userId, person.name]));
  const nameOf = (userId: string) => (userId === me ? 'You' : (names.get(userId) ?? 'Someone'));
  const photo = data?.photo;

  if (!photo) {
    return (
      <Screen title="Photo">
        <ErrorText>{loadError}</ErrorText>
        {loadError ? <Button title="Try again" icon="refresh" variant="secondary" onPress={reload} /> : null}
        {data ? <ThemedText>This photo is gone. They last 24 hours unless someone keeps their own.</ThemedText> : loadError ? null : <Loading slips={1} />}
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
    <Screen
      title={nameOf(photo.author)}
      subtitle={photo.expiresAt ? timeLeft(photo.expiresAt, new Date()) : formatDay(photo.createdAt)}
      lead={
        <PrintPaper>
          <WholePicture source={photo.source} label={photo.caption ?? `Photo from ${nameOf(photo.author)}`} />
          {photo.caption ? <PrintText roomy>{photo.caption}</PrintText> : null}
        </PrintPaper>
      }>
      <Reactions kind="photo" id={photo.id} reactions={photo.reactions} nameOf={nameOf} onChanged={reload} />
      {photo.author === me && photo.expiresAt ? (
        <Button title="Keep on the Memory Wall" icon="bookmark" onPress={() => run(() => keepPhoto(id))} busy={busy} />
      ) : null}
      <Comments kind="photo" id={photo.id} people={data?.people ?? []} nameOf={nameOf} />
      <ErrorText>{error}</ErrorText>
      {role === 'owner' || photo.author === me ? (
        <Apart>
          <Button title={confirming ? 'Tap again to delete' : 'Delete photo'} variant="danger" onPress={remove} busy={busy} />
        </Apart>
      ) : null}
    </Screen>
  );
}
