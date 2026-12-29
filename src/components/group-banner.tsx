import { useState } from 'react';

import { Button, ErrorText, TextField } from '@/components/form';
import { ColorPicker, EmojiPicker } from '@/components/group-identity';
import { Invitation } from '@/components/invitation';
import { useAction } from '@/hooks/use-action';
import { InkProvider } from '@/hooks/use-theme';
import { MAX_GROUP_NAME, MAX_MOTTO, saveGroupLook } from '@/lib/people';
import { useSession, type Group } from '@/lib/session';

/** The owner's editor. The card at the top is the one friends see on an invite. It changes as you type, and nothing is saved until you say so. */
export function GroupLookCard() {
  const { group, refresh } = useSession();
  const { run, busy, error } = useAction(() => {});
  const [draft, setDraft] = useState<Pick<Group, 'name' | 'emoji' | 'color' | 'motto'> | null>(null);
  if (!group) return null;

  if (!draft) {
    return <Button title="Change the group's look" icon="edit" variant="secondary" onPress={() => setDraft(group)} />;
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
      <Invitation emoji={draft.emoji} color={draft.color} name={draft.name.trim() || 'Your group'} line={draft.motto?.trim() || undefined}>
        <TextField label="Group name" value={draft.name} onChangeText={(name) => setDraft({ ...draft, name })} maxLength={MAX_GROUP_NAME} />
        <TextField label="Motto" value={draft.motto ?? ''} onChangeText={(motto) => setDraft({ ...draft, motto })} placeholder="Five plans, one happens" maxLength={MAX_MOTTO} />
        <EmojiPicker value={draft.emoji} onChange={(emoji) => setDraft({ ...draft, emoji })} />
        <ColorPicker value={draft.color} onChange={(color) => setDraft({ ...draft, color })} />
        <ErrorText>{error}</ErrorText>
        <Button title="Save the new look" onPress={save} busy={busy} disabled={draft.name.trim() === ''} />
        <Button title="Never mind" variant="secondary" onPress={() => setDraft(null)} />
      </Invitation>
    </InkProvider>
  );
}
