import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Choice, ErrorText, TextField } from '@/components/form';
import { Ledger } from '@/components/ledger';
import { RowLink } from '@/components/row-link';
import { Card, Section } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useAction } from '@/hooks/use-action';
import { useGroupData } from '@/hooks/use-group-data';
import { useSession } from '@/lib/session';
import { createSpace, loadSpaces, MAX_SPACE_NAME, MAX_SPACES, SPACE_EMOJIS, unusedIdeas } from '@/lib/spaces';

const SPACES_SHOWN = 6;

/** The group's topic boards, and a quick way to open another. */
export function SpacesCard() {
  const { session, group } = useSession();
  const { data, error: loadError, reload } = useGroupData(group?.id, loadSpaces);
  const { run, busy, error } = useAction(reload);
  const [opening, setOpening] = useState(false);
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState(SPACE_EMOJIS[0]);
  if (!group) return null;

  const me = session?.user.id;
  const names = new Map(data?.people.map((person) => [person.userId, person.name]));
  const nameOf = (userId: string) => (userId === me ? 'You' : (names.get(userId) ?? 'Someone'));
  const spaces = data?.spaces ?? [];
  // With none yet, there's nothing to look at but the ways to start one.
  const choosing = data !== null && spaces.length < MAX_SPACES && (opening || spaces.length === 0);

  function open(spaceName: string, icon: string) {
    run(async () => {
      await createSpace(group!.id, spaceName, icon);
      setOpening(false);
      setNaming(false);
      setName('');
    });
  }

  return (
    <Section title="Spaces">
      <ErrorText>{loadError ?? error}</ErrorText>
      {spaces.length > 0 ? (
      <Ledger items={spaces} keyOf={(space) => space.id} show={SPACES_SHOWN} what="spaces">
        {(space) => {
          const latest = space.latest ? `${nameOf(space.latest.author)}: ${space.latest.body}` : 'Nothing here yet';
          return (
            <RowLink
              href={{ pathname: '/space', params: { id: space.id } }}
              label={`${space.name}. ${latest}`}
              lead={
                <ThemedText allowFontScaling={false} style={styles.emoji}>
                  {space.emoji}
                </ThemedText>
              }>
              <ThemedText type="strong">{space.name}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                {latest}
              </ThemedText>
            </RowLink>
          );
        }}
      </Ledger>
      ) : null}
      {data && spaces.length > 0 && spaces.length < MAX_SPACES && !opening ? (
        <Button title="Open a space" icon="add" variant="secondary" onPress={() => setOpening(true)} />
      ) : null}
      {choosing ? (
        <Card title="Open a space">
          <ThemedText type="small">A place for each thing you keep talking about, so it doesn&apos;t get lost in the chat.</ThemedText>
          <View style={styles.wrap}>
            {unusedIdeas(spaces).map((idea) => (
              <Choice key={idea.name} plain role="radio" label={`${idea.emoji} ${idea.name}`} selected={false} onPress={() => open(idea.name, idea.emoji)} />
            ))}
            <Choice plain role="radio" label="Something else" selected={naming} onPress={() => setNaming(!naming)} />
          </View>
          {naming ? (
            <>
              <TextField label="Space name" value={name} onChangeText={setName} placeholder="Birthday plans" maxLength={MAX_SPACE_NAME} />
              <View style={styles.wrap}>
                {SPACE_EMOJIS.map((option) => (
                  <Choice key={option} plain role="radio" label={option} selected={emoji === option} onPress={() => setEmoji(option)} />
                ))}
              </View>
              <Button title="Open space" onPress={() => open(name.trim(), emoji)} busy={busy} disabled={name.trim() === ''} />
            </>
          ) : null}
          {opening && !naming ? <Button title="Never mind" variant="secondary" onPress={() => setOpening(false)} /> : null}
        </Card>
      ) : null}
    </Section>
  );
}

const styles = StyleSheet.create({
  emoji: { width: 36, fontSize: 26, lineHeight: 36, textAlign: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
});
