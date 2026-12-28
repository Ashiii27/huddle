import { Link } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, Choice, ErrorText, TextField } from '@/components/form';
import { Card } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useAction } from '@/hooks/use-action';
import { useGroupData } from '@/hooks/use-group-data';
import { useSession } from '@/lib/session';
import { createSpace, loadSpaces, MAX_SPACE_NAME, MAX_SPACES, SPACE_EMOJIS, unusedIdeas } from '@/lib/spaces';

/** The group's topic boards, and a quick way to open another. */
export function SpacesCard() {
  const { session, group } = useSession();
  const { data, error: loadError, reload } = useGroupData(group?.id, loadSpaces);
  const { run, busy, error } = useAction(reload);
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState(SPACE_EMOJIS[0]);
  if (!group) return null;

  const me = session?.user.id;
  const names = new Map(data?.people.map((person) => [person.userId, person.name]));
  const nameOf = (userId: string) => (userId === me ? 'You' : (names.get(userId) ?? 'Someone'));
  const spaces = data?.spaces ?? [];

  function open(spaceName: string, icon: string) {
    run(async () => {
      await createSpace(group!.id, spaceName, icon);
      setNaming(false);
      setName('');
    });
  }

  return (
    <Card title="Spaces">
      <ErrorText>{loadError ?? error}</ErrorText>
      {data && spaces.length === 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          A place for each thing you keep talking about, so it doesn&apos;t get lost in the chat.
        </ThemedText>
      ) : null}
      {spaces.map((space) => (
        <Link key={space.id} href={{ pathname: '/space', params: { id: space.id } }} asChild>
          <Pressable accessibilityRole="link" style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
            <ThemedText>
              {space.emoji} {space.name} ›
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
              {space.latest ? `${nameOf(space.latest.author)}: ${space.latest.body}` : 'Nothing here yet'}
            </ThemedText>
          </Pressable>
        </Link>
      ))}
      {data && spaces.length < MAX_SPACES ? (
        <View style={styles.wrap}>
          {unusedIdeas(spaces).map((idea) => (
            <Choice key={idea.name} role="radio" label={`+ ${idea.emoji} ${idea.name}`} selected={false} onPress={() => open(idea.name, idea.emoji)} />
          ))}
          <Choice role="radio" label="+ Something else" selected={naming} onPress={() => setNaming(!naming)} />
        </View>
      ) : null}
      {naming ? (
        <>
          <TextField label="Space name" value={name} onChangeText={setName} placeholder="Birthday plans" maxLength={MAX_SPACE_NAME} />
          <View style={styles.wrap}>
            {SPACE_EMOJIS.map((option) => (
              <Choice key={option} role="radio" label={option} selected={emoji === option} onPress={() => setEmoji(option)} />
            ))}
          </View>
          <Button title="Open space" variant="secondary" onPress={() => open(name.trim(), emoji)} busy={busy} disabled={name.trim() === ''} />
        </>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 44, justifyContent: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  pressed: { opacity: 0.7 },
});
