import { router } from 'expo-router';
import { useState } from 'react';

import { Button, ErrorText, TextField } from '@/components/form';
import { ColorPicker, EmojiPicker, GROUP_COLORS, GROUP_EMOJIS } from '@/components/group-identity';
import { Invitation } from '@/components/invitation';
import { Card, Screen, Tear } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { InkProvider } from '@/hooks/use-theme';
import { successHaptic } from '@/lib/haptics';
import { parseInviteCode } from '@/lib/invites';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';

/** No group yet: start one, or paste the invite link a friend sent. */
export default function WelcomeScreen() {
  const { session, profile, refresh, signOut } = useSession();

  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState<string>(GROUP_EMOJIS[0]);
  const [color, setColor] = useState<string>(GROUP_COLORS[0]);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [invite, setInvite] = useState('');
  const [inviteError, setInviteError] = useState<string | null>(null);

  async function createGroup() {
    if (!session) return;
    setCreating(true);
    setCreateError(null);
    const { error } = await supabase.from('groups').insert({ name: name.trim(), emoji, color, created_by: session.user.id });
    if (error) {
      setCreating(false);
      setCreateError(error.message);
      return;
    }
    successHaptic();
    await refresh();
  }

  function openInvite() {
    const code = parseInviteCode(invite);
    if (!code) {
      setInviteError("That doesn't look like a Huddle invite. Paste the whole link.");
      return;
    }
    setInviteError(null);
    router.push({ pathname: '/join', params: { code } });
  }

  return (
    <Screen title={`Hi, ${profile?.name ?? 'there'}`} subtitle="Join your friends, or bring them together.">
      <Card title="Got an invite?">
        <TextField
          label="Invite link or code"
          value={invite}
          onChangeText={setInvite}
          placeholder="https://…/join?code=…"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="go"
          onSubmitEditing={openInvite}
        />
        <ErrorText>{inviteError}</ErrorText>
        <Button title="Open invite" variant={name.trim() === '' ? 'primary' : 'secondary'} onPress={openInvite} disabled={invite.trim() === ''} />
      </Card>

      <InkProvider color={color}>
        <Invitation emoji={emoji} color={color} name={name.trim() || 'Your group'} line="Private, and invite-only">
          <ThemedText type="heading" accessibilityRole="header">
            Start a group
          </ThemedText>
          <TextField
            label="Group name"
            value={name}
            onChangeText={setName}
            placeholder="The usual suspects"
            maxLength={60}
          />
          <ThemedText type="smallBold">Emoji</ThemedText>
          <EmojiPicker value={emoji} onChange={setEmoji} />
          <ThemedText type="smallBold">Colour</ThemedText>
          <ColorPicker value={color} onChange={setColor} />
          <Tear />
          <ErrorText>{createError}</ErrorText>
          <Button title="Create group" variant={name.trim() === '' ? 'secondary' : 'primary'} onPress={createGroup} busy={creating} disabled={name.trim() === ''} />
        </Invitation>
      </InkProvider>

      <Button title="Sign out" variant="secondary" onPress={signOut} />
    </Screen>
  );
}
