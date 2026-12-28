import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, ErrorText, TextField } from '@/components/form';
import { ColorPicker, EmojiPicker, GroupBadge } from '@/components/group-identity';
import { Card } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useAction } from '@/hooks/use-action';
import { InkProvider } from '@/hooks/use-theme';
import { MAX_GROUP_NAME, MAX_MOTTO, saveGroupLook } from '@/lib/people';
import { useSession, type Group } from '@/lib/session';

/** The group's colours, emoji, name and motto. `hint` is a small line below them. */
export function GroupBanner({ group, hint }: { group: Pick<Group, 'name' | 'emoji' | 'color' | 'motto'>; hint?: string }) {
  return (
    <View style={[styles.banner, { backgroundColor: group.color + '33' }]}>
      <GroupBadge emoji={group.emoji} color={group.color} size={64} />
      <View style={styles.grow}>
        <ThemedText type="smallBold" style={styles.name}>
          {group.name}
        </ThemedText>
        {group.motto ? <ThemedText type="small">{group.motto}</ThemedText> : null}
        {hint ? (
          <ThemedText type="small" themeColor="textSecondary">
            {hint}
          </ThemedText>
        ) : null}
      </View>
    </View>
  );
}

/** The owner's editor. The banner above it changes as you type, and nothing is saved until you say so. */
export function GroupLookCard() {
  const { group, refresh } = useSession();
  const { run, busy, error } = useAction(() => {});
  const [draft, setDraft] = useState<Pick<Group, 'name' | 'emoji' | 'color' | 'motto'> | null>(null);
  if (!group) return null;

  if (!draft) {
    return <Button title="Change the banner" variant="secondary" onPress={() => setDraft(group)} />;
  }

  function save() {
    run(async () => {
      await saveGroupLook(group!.id, draft!);
      await refresh();
      setDraft(null);
    });
  }

  return (
    <InkProvider color={draft.color}>
      <Card title="Banner">
        <GroupBanner group={draft} />
        <TextField label="Group name" value={draft.name} onChangeText={(name) => setDraft({ ...draft, name })} maxLength={MAX_GROUP_NAME} />
        <TextField label="Motto" value={draft.motto ?? ''} onChangeText={(motto) => setDraft({ ...draft, motto })} placeholder="Five plans, one happens" maxLength={MAX_MOTTO} />
        <EmojiPicker value={draft.emoji} onChange={(emoji) => setDraft({ ...draft, emoji })} />
        <ColorPicker value={draft.color} onChange={(color) => setDraft({ ...draft, color })} />
        <ErrorText>{error}</ErrorText>
        <Button title="Save banner" onPress={save} busy={busy} disabled={draft.name.trim() === ''} />
        <Button title="Never mind" variant="secondary" onPress={() => setDraft(null)} />
      </Card>
    </InkProvider>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: Spacing.three },
  grow: { flex: 1 },
  name: { fontSize: 18, lineHeight: 24 },
});
