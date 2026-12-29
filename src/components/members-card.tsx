import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button, ErrorText, TextField } from '@/components/form';
import { ProfilePicture } from '@/components/profile-picture';
import { Icon } from '@/components/icon';
import { Ledger } from '@/components/ledger';
import { Loading } from '@/components/loading';
import { Card, Section } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { MinTap, Spacing } from '@/constants/theme';
import { useAction } from '@/hooks/use-action';
import { useGroupData } from '@/hooks/use-group-data';
import { loadPeople, MAX_NICKNAME, MAX_TITLE, nameMember, type Person } from '@/lib/people';
import { useSession } from '@/lib/session';

/** Everyone in the group. Tap someone to give them a nickname or a title. */
export function MembersCard() {
  const { session, group } = useSession();
  const { data, error, reload } = useGroupData(group?.id, loadPeople);
  const [editing, setEditing] = useState<string | null>(null);
  if (!group) return null;

  const members = (data ?? []).filter((person) => person.active);

  return (
    <Section title={data ? (members.length === 1 ? 'Just you' : `The ${members.length} of you`) : 'Friends'}>
      <ErrorText>{error}</ErrorText>
      {!data && !error ? <Loading slips={1} /> : null}
      {data ? (
        <ThemedText type="small" themeColor="textSecondary">
          Tap someone to give them a nickname or a title, or yourself to add a picture.
        </ThemedText>
      ) : null}
      <Ledger items={members} keyOf={(person) => person.userId}>
        {(person) => {
          const mine = person.userId === session?.user.id;
          const open = editing === person.userId;
          const below = [person.title, person.name === person.realName ? null : person.realName].filter(Boolean).join(' · ');
          return (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={[mine ? `${person.name}, you` : person.name, person.role === 'owner' ? 'Owner' : null, below || 'No title yet'].filter(Boolean).join(', ')}
                aria-expanded={open}
                onPress={() => setEditing(open ? null : person.userId)}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
                <Avatar person={person} size={48} />
                <View style={styles.grow}>
                  <ThemedText type="strong">
                    {person.name}
                    {mine ? ' (you)' : ''}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {below || 'No title yet'}
                  </ThemedText>
                </View>
                {person.role === 'owner' ? <ThemedText type="smallBold">Owner</ThemedText> : null}
                <Icon name={open ? 'expand_less' : 'edit'} size={20} color="textSecondary" />
              </Pressable>
              {open ? (
                <View style={styles.editor}>
                  <Card title={mine ? 'You' : person.name}>
                    {mine ? <ProfilePicture person={person} onChanged={reload} /> : null}
                    <NameEditor
                      groupId={group.id}
                      person={person}
                      onSaved={() => {
                        setEditing(null);
                        reload();
                      }}
                    />
                  </Card>
                </View>
              ) : null}
            </>
          );
        }}
      </Ledger>
    </Section>
  );
}

/** The two boxes under a member. Emptying one removes it. */
function NameEditor({ groupId, person, onSaved }: { groupId: string; person: Person; onSaved: () => void }) {
  const { run, busy, error } = useAction(() => {});
  const [nickname, setNickname] = useState(person.name === person.realName ? '' : person.name);
  const [title, setTitle] = useState(person.title ?? '');

  function save() {
    run(async () => {
      await nameMember(groupId, person.userId, nickname, title);
      onSaved();
    });
  }

  return (
    <View style={styles.names}>
      <TextField label="Nickname" value={nickname} onChangeText={setNickname} placeholder={person.realName} maxLength={MAX_NICKNAME} />
      <TextField label="Title" value={title} onChangeText={setTitle} placeholder="Always late" maxLength={MAX_TITLE} />
      <ErrorText>{error}</ErrorText>
      <Button title="Save" onPress={save} busy={busy} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: MinTap },
  grow: { flex: 1 },
  editor: { paddingVertical: Spacing.two },
  names: { gap: Spacing.two },
  pressed: { opacity: 0.6 },
});
