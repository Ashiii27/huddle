import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';

import { Comments } from '@/components/comments';
import { Button, ErrorText } from '@/components/form';
import { Loading } from '@/components/loading';
import { Reactions } from '@/components/reactions';
import { Apart, Card, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { useAction } from '@/hooks/use-action';
import { useGroupData } from '@/hooks/use-group-data';
import { formatWhen } from '@/lib/plan-times';
import { useSession } from '@/lib/session';
import { deletePost, loadPost } from '@/lib/spaces';

/** One post and its comments. */
export default function PostScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, group, role } = useSession();
  const load = useCallback((groupId: string) => loadPost(groupId, id), [id]);
  const { data, error: loadError, reload } = useGroupData(group?.id, load);
  const { run, busy, error } = useAction(reload);
  const [confirming, setConfirming] = useState(false);

  const me = session?.user.id;
  const names = new Map(data?.people.map((person) => [person.userId, person.name]));
  const nameOf = (userId: string) => (userId === me ? 'You' : (names.get(userId) ?? 'Someone'));
  const post = data?.post;

  if (!post) {
    return (
      <Screen title="Post">
        <ErrorText>{loadError}</ErrorText>
        {loadError ? <Button title="Try again" icon="refresh" variant="secondary" onPress={reload} /> : null}
        {data ? <ThemedText>This post was deleted.</ThemedText> : loadError ? null : <Loading slips={1} />}
      </Screen>
    );
  }

  function remove() {
    if (!confirming) return setConfirming(true);
    run(async () => {
      await deletePost(id);
      if (router.canGoBack()) router.back();
      else router.replace('/hangout');
    });
  }

  return (
    <Screen title={nameOf(post.author)} subtitle={formatWhen(post.createdAt)}>
      <Card>
        <ThemedText selectable>{post.body}</ThemedText>
        <Reactions kind="post" id={post.id} reactions={post.reactions} nameOf={nameOf} onChanged={reload} />
      </Card>
      <Comments kind="post" id={post.id} people={data?.people ?? []} nameOf={nameOf} />
      <ErrorText>{error}</ErrorText>
      {role === 'owner' || post.author === me ? (
        <Apart>
          <Button title={confirming ? 'Tap again to delete' : 'Delete post'} variant="danger" onPress={remove} busy={busy} />
        </Apart>
      ) : null}
    </Screen>
  );
}
