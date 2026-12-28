import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button, Choice, ErrorText, TextField } from '@/components/form';
import { Reactions } from '@/components/reactions';
import { Card } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useAction } from '@/hooks/use-action';
import { useGroupData } from '@/hooks/use-group-data';
import type { Person } from '@/lib/people';
import { useSession } from '@/lib/session';
import {
  clearStatus,
  INVITES,
  joinedText,
  joinStatus,
  loadGroupStatuses,
  MAX_STATUS_LENGTH,
  MOODS,
  setInvite,
  setMood,
  sortStatuses,
  untilText,
  type Status,
} from '@/lib/statuses';

/** What friends are up to, and yours in one tap. Moods are left to the Hangout tab. */
export function WhosAround({ withMoods = false }: { withMoods?: boolean }) {
  const { session, group } = useSession();
  const { data, error: loadError, reload } = useGroupData(group?.id, loadGroupStatuses);
  const { run, busy, error } = useAction(reload);
  if (!group) return null;

  const me = session?.user.id ?? '';
  const names = new Map(data?.people.map((person) => [person.userId, person.name]));
  const nameOf = (userId: string) => (userId === me ? 'You' : (names.get(userId) ?? 'Someone'));
  const personOf = (userId: string) => data?.people.find((person) => person.userId === userId);
  const { mine, friends } = sortStatuses(data?.statuses ?? [], me, new Date());

  return (
    <>
      <Card title="Who's around">
        <ErrorText>{loadError ?? error}</ErrorText>
        {friends.map((status) => (
          <StatusRow key={status.id} status={status} person={personOf(status.userId)} nameOf={nameOf} joined={joinedText(status.joined, me, nameOf)} onReacted={reload}>
            {status.joinable ? (
              <Choice
                role="checkbox"
                label="I'm in"
                selected={status.joined.includes(me)}
                onPress={() => run(() => joinStatus(status.id, !status.joined.includes(me)))}
              />
            ) : null}
          </StatusRow>
        ))}
        {data && friends.length === 0 ? (
          <ThemedText type="small" themeColor="textSecondary">
            Nobody yet. Go first?
          </ThemedText>
        ) : null}
        {mine ? (
          <StatusRow status={mine} person={personOf(me)} nameOf={nameOf} joined={joinedText(mine.joined, me, nameOf)} onReacted={reload}>
            <Button title="Clear" variant="secondary" onPress={() => run(() => clearStatus(group.id))} disabled={busy} />
          </StatusRow>
        ) : null}
        {data ? (
          <View style={styles.wrap}>
            {INVITES.filter((preset) => mine?.words !== preset.words).map((preset) => (
              <Choice
                key={preset.words}
                role="radio"
                label={`${preset.emoji} ${preset.words}`}
                selected={false}
                onPress={() => run(() => setInvite(group.id, preset))}
              />
            ))}
          </View>
        ) : null}
      </Card>
      {withMoods ? <MoodCard onSet={(emoji, words) => run(() => setMood(group.id, emoji, words))} busy={busy} /> : null}
    </>
  );
}

type StatusRowProps = {
  status: Status;
  person: Person | undefined;
  nameOf: (userId: string) => string;
  joined: string | null;
  onReacted: () => void;
  children?: ReactNode;
};

function StatusRow({ status, person, nameOf, joined, onReacted, children }: StatusRowProps) {
  return (
    <View>
      <View style={styles.row}>
        <Avatar person={person} />
        <View style={styles.grow}>
          <ThemedText>
            {nameOf(status.userId)} · {status.emoji}
            {status.words ? ` ${status.words}` : ''}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {untilText(status.endsAt, new Date())}
            {joined ? ` · ${joined}` : ''}
          </ThemedText>
        </View>
        {children}
      </View>
      <Reactions kind="status" id={status.id} reactions={status.reactions} nameOf={nameOf} onChanged={onReacted} />
    </View>
  );
}

function MoodCard({ onSet, busy }: { onSet: (emoji: string, words: string) => void; busy: boolean }) {
  const [emoji, setEmoji] = useState<string | null>(null);
  const [words, setWords] = useState('');

  function share() {
    if (!emoji) return;
    onSet(emoji, words);
    setEmoji(null);
    setWords('');
  }

  return (
    <Card title="How are you?">
      <View style={styles.wrap}>
        {MOODS.map((mood) => (
          <Choice key={mood} role="radio" label={mood} selected={emoji === mood} onPress={() => setEmoji(emoji === mood ? null : mood)} />
        ))}
      </View>
      {emoji ? (
        <>
          <TextField label="A few words (optional)" value={words} onChangeText={setWords} placeholder="Exams till Friday" maxLength={MAX_STATUS_LENGTH} />
          <Button title="Share mood" variant="secondary" onPress={share} disabled={busy} />
        </>
      ) : (
        <ThemedText type="small" themeColor="textSecondary">
          Shows for a day, or until you change it.
        </ThemedText>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 44 },
  grow: { flex: 1 },
});
