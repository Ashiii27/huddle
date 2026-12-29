import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button, ErrorText, TextField } from '@/components/form';
import { Ledger } from '@/components/ledger';
import { Loading } from '@/components/loading';
import { RowLink } from '@/components/row-link';
import { Apart, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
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
        {loadError ? <Button title="Try again" icon="refresh" variant="secondary" onPress={reload} /> : null}
        {data ? <ThemedText>This space was deleted.</ThemedText> : loadError ? null : <Loading slips={1} />}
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
      <ErrorText>{error ?? loadError}</ErrorText>
      <TextField label="Share something" value={draft} onChangeText={setDraft} placeholder="A link, an idea, a question…" maxLength={MAX_POST_LENGTH} multiline />
      {draft.trim() !== '' ? <Button title="Post" onPress={post} busy={busy} /> : null}
      {data.posts.length === 0 ? <ThemedText themeColor="textSecondary">Nothing here yet. Whatever you share stays put, so nobody has to scroll back for it.</ThemedText> : null}
      <Ledger items={data.posts} keyOf={(item) => item.id}>
        {(item) => {
          const name = nameOf(item.author);
          const replies = item.comments === 0 ? null : item.comments === 1 ? '1 comment' : `${item.comments} comments`;
          const below = [reactionSummary(item.reactions), replies].filter(Boolean).join(' · ');
          return (
            <RowLink arrow={false} href={{ pathname: '/post', params: { id: item.id } }} label={[name, item.body, below].filter(Boolean).join('. ')}>
              <View style={styles.author}>
                <Avatar person={data.people.find((person) => person.userId === item.author)} size={30} />
                <View style={styles.words}>
                  <ThemedText type="smallBold">{name}</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {formatWhen(item.createdAt)}
                  </ThemedText>
                </View>
              </View>
              <ThemedText numberOfLines={8} style={styles.body}>
                {item.body}
              </ThemedText>
              {below ? <ThemedText type="small">{below}</ThemedText> : null}
            </RowLink>
          );
        }}
      </Ledger>
      {canDelete ? (
        <Apart>
          <Button title={confirming ? 'Tap again to delete it and every post' : 'Delete space'} variant="danger" onPress={remove} busy={busy} />
        </Apart>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  author: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  words: { flex: 1 },
  body: { paddingVertical: Spacing.one },
});
