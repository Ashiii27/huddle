import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button, ErrorText, TextField } from '@/components/form';
import { ProfilePicture } from '@/components/profile-picture';
import { Card } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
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
    <Card title={members.length === 1 ? '1 member' : `${members.length} members`}>
      <ThemedText type="small" themeColor="textSecondary">
        Tap someone to give them a nickname or a title, or yourself to add a picture.
      </ThemedText>
      <ErrorText>{error}</ErrorText>
      {members.map((person) => (
        <View key={person.userId}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: editing === person.userId }}
            onPress={() => setEditing(editing === person.userId ? null : person.userId)}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
            <Avatar person={person} />
            <View style={styles.grow}>
              <ThemedText>
                {person.name}
                {person.userId === session?.user.id ? ' (you)' : ''}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {[person.title, person.name === person.realName ? null : person.realName].filter(Boolean).join(' · ') || 'No title yet'}
              </ThemedText>
            </View>
            {person.role === 'owner' ? (
              <ThemedText type="small" themeColor="textSecondary">
                Owner
              </ThemedText>
            ) : null}
          </Pressable>
          {editing === person.userId && person.userId === session?.user.id ? <ProfilePicture person={person} onChanged={reload} /> : null}
          {editing === person.userId ? (
            <NameEditor
              groupId={group.id}
              person={person}
              onSaved={() => {
                setEditing(null);
                reload();
              }}
            />
          ) : null}
        </View>
      ))}
    </Card>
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
    <View style={styles.editor}>
      <TextField label="Nickname" value={nickname} onChangeText={setNickname} placeholder={person.realName} maxLength={MAX_NICKNAME} />
      <TextField label="Title" value={title} onChangeText={setTitle} placeholder="Always late" maxLength={MAX_TITLE} />
      <ErrorText>{error}</ErrorText>
      <Button title="Save" variant="secondary" onPress={save} busy={busy} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 48 },
  grow: { flex: 1 },
  editor: { gap: Spacing.two, paddingVertical: Spacing.two },
  pressed: { opacity: 0.7 },
});
