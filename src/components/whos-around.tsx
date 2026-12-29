import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button, Choice, ErrorText, TextField } from '@/components/form';
import { Loading } from '@/components/loading';
import { Reactions } from '@/components/reactions';
import { Card, Section } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { MinTap, Radius, Spacing } from '@/constants/theme';
import { useAction } from '@/hooks/use-action';
import { useChoice } from '@/hooks/use-choice';
import { useGroupData } from '@/hooks/use-group-data';
import { useTheme } from '@/hooks/use-theme';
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
  type Preset,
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
      {withMoods && data ? (
        <View>
          <FaceStrip people={data.people.filter((person) => person.active)} statuses={mine ? [mine, ...friends] : friends} me={me} />
          <MoodPicker onSet={(emoji, words) => run(() => setMood(group.id, emoji, words))} busy={busy} />
        </View>
      ) : null}
      {withMoods && !data && !loadError ? <Loading slips={1} /> : null}
      <Section title="Who's around">
        <ErrorText>{loadError ?? error}</ErrorText>
        {friends.map((status) => (
          <FriendSlip key={status.id} status={status} person={personOf(status.userId)} me={me} nameOf={nameOf} onChanged={reload} />
        ))}
        {mine ? (
          <StatusSlip status={mine} person={personOf(me)} nameOf={nameOf} joined={joinedText(mine.joined, me, nameOf)} onReacted={reload}>
            <Button title="Clear" compact variant="secondary" onPress={() => run(() => clearStatus(group.id))} disabled={busy} />
          </StatusSlip>
        ) : null}
        {data && friends.length === 0 && !mine ? <ThemedText themeColor="textSecondary">Nobody yet. Go first?</ThemedText> : null}
        {data ? (
          <View style={styles.presets}>
            {INVITES.filter((preset) => mine?.words !== preset.words).map((preset) => (
              <PresetButton key={preset.words} preset={preset} onPress={() => run(() => setInvite(group.id, preset))} />
            ))}
          </View>
        ) : null}
      </Section>
    </>
  );
}

type FriendSlipProps = { status: Status; person: Person | undefined; me: string; nameOf: (userId: string) => string; onChanged: () => void };

/** A friend's status. Saying you're in, or that you can't after all, shows before it's saved. */
function FriendSlip({ status, person, me, nameOf, onChanged }: FriendSlipProps) {
  const { value: joining, choose, error } = useChoice(status.joined.includes(me), onChanged);
  const others = status.joined.filter((userId) => userId !== me);
  return (
    <StatusSlip status={status} person={person} nameOf={nameOf} joined={joinedText(joining ? [me, ...others] : others, me, nameOf)} error={error} onReacted={onChanged}>
      {status.joinable ? <Choice role="checkbox" label="I'm in" selected={joining} onPress={() => choose(!joining, () => joinStatus(status.id, !joining))} /> : null}
    </StatusSlip>
  );
}

/** Something friends can join, set in one tap. The emoji sits above the words so three fit across a phone. */
function PresetButton({ preset, onPress }: { preset: Preset; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Tell everyone: ${preset.words}`}
      onPress={onPress}
      style={({ pressed }) => [styles.preset, { backgroundColor: theme.deskDeep }, pressed && styles.pressed]}>
      <ThemedText allowFontScaling={false} style={styles.moodText}>
        {preset.emoji}
      </ThemedText>
      <ThemedText type="smallBold" style={styles.presetWords}>
        {preset.words}
      </ThemedText>
    </Pressable>
  );
}

/** Everyone in the group, you first, then whoever's around. A ring means you can join them. */
function FaceStrip({ people, statuses, me }: { people: Person[]; statuses: Status[]; me: string }) {
  const theme = useTheme();
  const statusOf = (person: Person) => statuses.find((status) => status.userId === person.userId);
  const rank = (person: Person) => (person.userId === me ? 0 : statusOf(person)?.joinable ? 1 : statusOf(person) ? 2 : 3);
  const inOrder = [...people].sort((a, b) => rank(a) - rank(b));
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip} contentContainerStyle={styles.faces}>
      {inOrder.map((person) => {
        const status = statusOf(person);
        const name = person.userId === me ? 'You' : person.name;
        return (
          <View key={person.userId} style={styles.face} accessible accessibilityLabel={[name, status ? `${status.emoji} ${status.words ?? ''}`.trim() : null].filter(Boolean).join(', ')}>
            <View style={[styles.ring, status?.joinable && { borderColor: theme.spot }]}>
              <Avatar person={person} size={FACE} />
              {status ? (
                <View style={[styles.bubble, { backgroundColor: theme.white, borderColor: theme.desk }]}>
                  <ThemedText allowFontScaling={false} style={styles.bubbleText}>
                    {status.emoji}
                  </ThemedText>
                </View>
              ) : null}
            </View>
            <ThemedText type="smallBold" numberOfLines={1}>
              {name}
            </ThemedText>
          </View>
        );
      })}
    </ScrollView>
  );
}

type StatusSlipProps = {
  status: Status;
  person: Person | undefined;
  nameOf: (userId: string) => string;
  joined: string | null;
  error?: string | null;
  onReacted: () => void;
  children?: ReactNode;
};

/** One person's status. Something you can join is a green slip. A mood is only worth a look, so it's a line on the desk. */
function StatusSlip({ status, person, nameOf, joined, error = null, onReacted, children }: StatusSlipProps) {
  const what = `${status.emoji}${status.words ? ` ${status.words}` : ''}`;
  const until = `${joined ? `${joined} · ` : ''}${untilText(status.endsAt, new Date())}`;
  if (!status.joinable) {
    return (
      <Reactions kind="status" id={status.id} reactions={status.reactions} nameOf={nameOf} onChanged={onReacted}>
        <View style={[styles.row, styles.mood]}>
          <Avatar person={person} size={44} />
          <View style={styles.grow}>
            <ThemedText type="strong">{nameOf(status.userId)}</ThemedText>
            <ThemedText>{what}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {until}
            </ThemedText>
          </View>
          {children}
        </View>
      </Reactions>
    );
  }
  return (
    <Card paper="green">
      <View style={styles.row}>
        <Avatar person={person} size={36} />
        <View style={styles.grow}>
          <ThemedText type="strong">{nameOf(status.userId)}</ThemedText>
          <ThemedText>{what}</ThemedText>
        </View>
        {children}
      </View>
      <ErrorText>{error}</ErrorText>
      <View style={styles.reactions}>
        <Reactions kind="status" id={status.id} reactions={status.reactions} nameOf={nameOf} onChanged={onReacted}>
          <ThemedText type="small" style={styles.grow}>
            {until}
          </ThemedText>
        </Reactions>
      </View>
    </Card>
  );
}

/** Pick a face, add a few words if you like, and share it. */
function MoodPicker({ onSet, busy }: { onSet: (emoji: string, words: string) => void; busy: boolean }) {
  const theme = useTheme();
  const [emoji, setEmoji] = useState<string | null>(null);
  const [words, setWords] = useState('');

  function share() {
    if (!emoji) return;
    onSet(emoji, words);
    setEmoji(null);
    setWords('');
  }

  return (
    <View style={styles.picker}>
      <ThemedText type="smallBold" accessibilityRole="header">
        How are you?
      </ThemedText>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.strip} contentContainerStyle={styles.moods}>
        {MOODS.map((mood) => (
          <Pressable
            key={mood}
            accessibilityRole="radio"
            accessibilityLabel={mood}
            aria-checked={emoji === mood}
            onPress={() => setEmoji(emoji === mood ? null : mood)}
            style={({ pressed }) => [styles.moodTap, { backgroundColor: emoji === mood ? theme.spot : theme.deskDeep }, pressed && styles.pressed]}>
            <ThemedText allowFontScaling={false} style={styles.moodText}>
              {mood}
            </ThemedText>
          </Pressable>
        ))}
      </ScrollView>
      {emoji ? (
        <>
          <TextField label="A few words (optional)" value={words} onChangeText={setWords} placeholder="Exams till Friday" maxLength={MAX_STATUS_LENGTH} />
          <Button title="Share mood" onPress={share} busy={busy} />
          <ThemedText type="small" themeColor="textSecondary">
            Shows for a day, or until you change it.
          </ThemedText>
        </>
      ) : null}
    </View>
  );
}

const FACE = 60;

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two + Spacing.half },
  // Takes the line, and sends the emoji to the next one when there's no room for both.
  mood: { flexGrow: 1, flexShrink: 1, flexBasis: 190 },
  grow: { flex: 1 },
  // Its buttons need 44 points to tap but not to look at, so the slip closes up around them.
  reactions: { marginTop: -Spacing.one, marginBottom: -(Spacing.two + Spacing.one) },
  presets: { flexDirection: 'row', gap: Spacing.two },
  preset: { flex: 1, minHeight: 64, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Spacing.one, paddingVertical: Spacing.one, borderRadius: Radius.control },
  presetWords: { textAlign: 'center' },
  // Runs off both edges of the phone, so it's clear there's more to see.
  strip: { marginHorizontal: -Spacing.three },
  faces: { paddingHorizontal: Spacing.three, gap: Spacing.one },
  face: { width: 76, alignItems: 'center' },
  ring: { padding: 3, borderWidth: 3, borderRadius: FACE, borderColor: 'transparent' },
  bubble: { position: 'absolute', right: -3, bottom: -2, width: 30, height: 30, borderRadius: 15, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  bubbleText: { fontSize: 15, lineHeight: 21 },
  picker: { gap: Spacing.two, paddingTop: Spacing.three },
  moods: { paddingHorizontal: Spacing.three, gap: 6 },
  moodTap: { width: MinTap, height: MinTap, borderRadius: Radius.control, alignItems: 'center', justifyContent: 'center' },
  moodText: { fontSize: 24, lineHeight: 32 },
  pressed: { opacity: 0.6 },
});
