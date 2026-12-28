import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button, Choice, ErrorText, TextField } from '@/components/form';
import { Reactions } from '@/components/reactions';
import { Card, Section } from '@/components/screen';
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
      <Section title="Who's around">
        <ErrorText>{loadError ?? error}</ErrorText>
        {friends.map((status) => (
          <StatusSlip key={status.id} status={status} person={personOf(status.userId)} nameOf={nameOf} joined={joinedText(status.joined, me, nameOf)} onReacted={reload}>
            {status.joinable ? (
              <Choice
                role="checkbox"
                label="I'm in"
                selected={status.joined.includes(me)}
                onPress={() => run(() => joinStatus(status.id, !status.joined.includes(me)))}
              />
            ) : null}
          </StatusSlip>
        ))}
        {mine ? (
          <StatusSlip status={mine} person={personOf(me)} nameOf={nameOf} joined={joinedText(mine.joined, me, nameOf)} onReacted={reload}>
            <Button title="Clear" variant="secondary" onPress={() => run(() => clearStatus(group.id))} disabled={busy} />
          </StatusSlip>
        ) : null}
        {data && friends.length === 0 && !mine ? <ThemedText themeColor="textSecondary">Nobody yet. Go first?</ThemedText> : null}
        {data ? (
          <View style={styles.presets}>
            {INVITES.filter((preset) => mine?.words !== preset.words).map((preset) => (
              <View key={preset.words} style={styles.preset}>
                <Choice plain role="radio" label={`${preset.emoji} ${preset.words}`} selected={false} onPress={() => run(() => setInvite(group.id, preset))} />
              </View>
            ))}
          </View>
        ) : null}
      </Section>
      {withMoods ? <MoodCard onSet={(emoji, words) => run(() => setMood(group.id, emoji, words))} busy={busy} /> : null}
    </>
  );
}

type StatusSlipProps = {
  status: Status;
  person: Person | undefined;
  nameOf: (userId: string) => string;
  joined: string | null;
  onReacted: () => void;
  children?: ReactNode;
};

/** One friend's status. Green means you can join in. A mood is on plain paper. */
function StatusSlip({ status, person, nameOf, joined, onReacted, children }: StatusSlipProps) {
  return (
    <Card paper={status.joinable ? 'green' : 'white'}>
      <View style={styles.row}>
        <Avatar person={person} size={44} />
        <View style={styles.grow}>
          <ThemedText type="strong">{nameOf(status.userId)}</ThemedText>
          <ThemedText>
            {status.emoji}
            {status.words ? ` ${status.words}` : ''}
          </ThemedText>
        </View>
        {children}
      </View>
      <View style={styles.reactions}>
        <Reactions kind="status" id={status.id} reactions={status.reactions} nameOf={nameOf} onChanged={onReacted}>
          <ThemedText type="small" style={styles.grow}>
            {joined ? `${joined} · ` : ''}
            {untilText(status.endsAt, new Date())}
          </ThemedText>
        </Reactions>
      </View>
    </Card>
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
          <Choice key={mood} plain role="radio" label={mood} selected={emoji === mood} onPress={() => setEmoji(emoji === mood ? null : mood)} />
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
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two + Spacing.half },
  grow: { flex: 1 },
  // Its buttons need 44 points to tap but not to look at, so the slip closes up around them.
  reactions: { marginTop: -Spacing.one, marginBottom: -(Spacing.two + Spacing.one) },
  // Side by side when they fit, however many are left.
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  preset: { flexGrow: 1 },
});
