import { Link, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable } from 'react-native';

import { Button, ErrorText, TextField } from '@/components/form';
import { Card, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { useAction } from '@/hooks/use-action';
import { useGroupData } from '@/hooks/use-group-data';
import { formatWhen } from '@/lib/plan-times';
import { reactionSummary } from '@/lib/reactions';
import { useSession } from '@/lib/session';
import { addPost, deleteSpace, loadSpace, MAX_POST_LENGTH } from '@/lib/spaces';

/** One space: write a post, and read what others wrote, newest first. */
export default function SpaceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, group, role } = useSession();
  const load = useCallback((groupId: string) => loadSpace(groupId, id), [id]);
  const { data, error: loadError, reload } = useGroupData(group?.id, load);
  const { run, busy, error } = useAction(reload);
  const [draft, setDraft] = useState('');
  const [confirming, setConfirming] = useState(false);

  const me = session?.user.id;
  const names = new Map(data?.people.map((person) => [person.userId, person.name]));
  const nameOf = (userId: string) => (userId === me ? 'You' : (names.get(userId) ?? 'Someone'));
  const space = data?.space;

  if (!space) {
    return (
      <Screen title="Space">
        <ErrorText>{loadError}</ErrorText>
        <ThemedText themeColor="textSecondary">{data ? 'This space was deleted.' : loadError ? '' : 'Loading…'}</ThemedText>
      </Screen>
    );
  }

  // The same rule the database checks: with posts in it, only the owner can.
  const canDelete = role === 'owner' || (space.createdBy === me && data.posts.length === 0);

  function remove() {
    if (!confirming) return setConfirming(true);
    run(async () => {
      await deleteSpace(id);
      if (router.canGoBack()) router.back();
      else router.replace('/hangout');
    });
  }

  function post() {
    run(async () => {
      await addPost(id, draft.trim());
      setDraft('');
    });
  }

  return (
    <Screen title={`${space.emoji} ${space.name}`}>
      <Card title="Share something">
        <TextField label="Your post" value={draft} onChangeText={setDraft} placeholder="A link, an idea, a question…" maxLength={MAX_POST_LENGTH} multiline />
        {draft.trim() !== '' ? <Button title="Post" onPress={post} busy={busy} color={group?.color} /> : null}
        <ErrorText>{error ?? loadError}</ErrorText>
      </Card>
      {data.posts.map((item) => (
        <Link key={item.id} href={{ pathname: '/post', params: { id: item.id } }} asChild>
          <Pressable accessibilityRole="link" style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
            <Card title={nameOf(item.author)}>
              <ThemedText>{item.body}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {[formatWhen(item.createdAt), reactionSummary(item.reactions)].filter(Boolean).join(' · ')} · {item.comments === 0 ? 'Comment' : item.comments === 1 ? '1 comment' : `${item.comments} comments`} ›
              </ThemedText>
            </Card>
          </Pressable>
        </Link>
      ))}
      {canDelete ? (
        <Button title={confirming ? 'Tap again to delete it and every post' : 'Delete space'} variant="danger" onPress={remove} busy={busy} />
      ) : null}
    </Screen>
  );
}
