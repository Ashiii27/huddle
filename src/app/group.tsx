import { Fragment, useEffect, useState } from 'react';
import { Platform, Share, StyleSheet, View } from 'react-native';

import { Button, ErrorText } from '@/components/form';
import { GroupLookCard } from '@/components/group-banner';
import { GroupBadge } from '@/components/group-identity';
import { MembersCard } from '@/components/members-card';
import { Apart, Card, Columns, Rule, Screen, Section, Tear } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { UpiIdCard } from '@/components/upi-id-card';
import { Spacing } from '@/constants/theme';
import { inviteUrl } from '@/lib/invites';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';

type Invite = { id: string; expires_at: string; max_uses: number; uses: number };

/** Who's in the group, invite links (owner), and account actions. */
export default function GroupScreen() {
  const { session, profile, group, role, refresh, signOut } = useSession();
  const isOwner = role === 'owner';

  const [invites, setInvites] = useState<Invite[]>([]);
  const [newLink, setNewLink] = useState<string | null>(null);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);

  const groupId = group?.id;

  const [reloadKey, setReloadKey] = useState(0);
  const load = () => setReloadKey((key) => key + 1);

  useEffect(() => {
    if (!groupId || !isOwner) return;
    let active = true;
    loadInvites(groupId)
      .then((loaded) => active && setInvites(loaded))
      .catch((loadError: Error) => active && setError(loadError.message));
    return () => {
      active = false;
    };
  }, [groupId, isOwner, reloadKey]);

  async function createInvite() {
    if (!groupId) return;
    setBusy(true);
    setError(null);
    const { data, error: inviteError } = await supabase.rpc('create_invite', { gid: groupId }).single();
    setBusy(false);
    if (inviteError || !data) return setError(inviteError?.message ?? 'Could not create an invite.');
    const link = inviteUrl((data as { code: string }).code);
    setNewLink(link);
    await shareLink(link);
    load();
  }

  async function shareLink(link: string) {
    const message = `Join ${group?.name} on Huddle: ${link}`;
    setShareNote(null);
    try {
      if (Platform.OS !== 'web') {
        await Share.share({ message });
      } else if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ text: message });
      } else {
        await navigator.clipboard.writeText(link);
        setShareNote('Link copied. Paste it in your group chat.');
      }
    } catch {
      // Closing the share sheet is not an error.
    }
  }

  async function revoke(id: string) {
    const { error: revokeError } = await supabase.from('invites').update({ revoked_at: new Date().toISOString() }).eq('id', id);
    if (revokeError) return setError(revokeError.message);
    setNewLink(null);
    load();
  }

  async function leave() {
    if (!confirmLeave) return setConfirmLeave(true);
    if (!groupId || !session) return;
    const { error: leaveError } = await supabase
      .from('memberships')
      .update({ left_at: new Date().toISOString() })
      .eq('group_id', groupId)
      .eq('user_id', session.user.id);
    if (leaveError) return setError(leaveError.message);
    await refresh();
  }

  if (!group) return null;

  return (
    <Screen title={group.name} subtitle={group.motto ?? undefined} action={<GroupBadge emoji={group.emoji} color={group.color} size={56} />} wide>
      <ErrorText>{error}</ErrorText>
      <Columns headings={isOwner ? [0] : [0, 1]}>
        {[
          <MembersCard key="members" />,
          <Fragment key="rest">
            {isOwner ? (
              <Card>
                <ThemedText type="headline" accessibilityRole="header">
                  Invite friends
                </ThemedText>
                {newLink ? (
                  <>
                    <ThemedText>Here&apos;s your link. It&apos;s only shown this once, so share it now.</ThemedText>
                    <ThemedText type="code" selectable>
                      {newLink}
                    </ThemedText>
                    <Tear />
                    <Button title="Share link again" icon="share" onPress={() => shareLink(newLink)} />
                  </>
                ) : (
                  <ThemedText>A link works for 7 days and up to 10 people. You can cancel it any time.</ThemedText>
                )}
                {shareNote ? <ThemedText type="small">{shareNote}</ThemedText> : null}
                {newLink ? null : <Tear />}
                <Button title={newLink ? 'Make another link' : 'Create invite link'} icon="person_add" variant={newLink ? 'secondary' : 'primary'} onPress={createInvite} busy={busy} />
                {invites.map((invite) => {
                  const until = new Date(invite.expires_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
                  return (
                    <View key={invite.id}>
                      <Rule />
                      <View style={styles.inviteRow}>
                        <View style={styles.inviteText}>
                          <ThemedText type="strong">
                            Used {invite.uses} of {invite.max_uses} times
                          </ThemedText>
                          <ThemedText type="small">Works until {until}</ThemedText>
                        </View>
                        <Button title="Cancel" compact variant="danger" onPress={() => revoke(invite.id)} />
                      </View>
                    </View>
                  );
                })}
              </Card>
            ) : (
              <Section title="Invite friends">
                <ThemedText>Ask the group owner for an invite link.</ThemedText>
              </Section>
            )}

            <UpiIdCard />
            {isOwner ? <GroupLookCard /> : null}

            <Section title="Your account">
              <View>
                <ThemedText type="strong">{profile?.name}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {session?.user.email}
                </ThemedText>
              </View>
              <Button title="Sign out" icon="logout" variant="secondary" onPress={signOut} />
            </Section>
            {!isOwner ? (
              <Apart>
                <Button title={confirmLeave ? 'Tap again to leave the group' : 'Leave group'} variant="danger" onPress={leave} />
              </Apart>
            ) : null}
          </Fragment>,
        ]}
      </Columns>
    </Screen>
  );
}

const styles = StyleSheet.create({
  inviteRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingTop: Spacing.two },
  inviteText: { flex: 1 },
});

/** Links that still work: not cancelled, not expired, not used up. */
async function loadInvites(groupId: string): Promise<Invite[]> {
  const { data, error } = await supabase
    .from('invites')
    .select('id, expires_at, max_uses, uses')
    .eq('group_id', groupId)
    .is('revoked_at', null)
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as Invite[]).filter((invite) => invite.uses < invite.max_uses);
}
