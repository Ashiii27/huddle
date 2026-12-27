import { useEffect, useState } from 'react';
import { Platform, Share, StyleSheet, View } from 'react-native';

import { Button, ErrorText } from '@/components/form';
import { GroupBadge } from '@/components/group-identity';
import { Card, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { UpiIdCard } from '@/components/upi-id-card';
import { Spacing } from '@/constants/theme';
import { inviteUrl } from '@/lib/invites';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';

type Member = { user_id: string; role: 'owner' | 'member'; name: string | null };
type Invite = { id: string; expires_at: string; max_uses: number; uses: number };

/** Who's in the group, invite links (owner), and account actions. */
export default function GroupScreen() {
  const { session, profile, group, role, refresh } = useSession();
  const isOwner = role === 'owner';

  const [members, setMembers] = useState<Member[]>([]);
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
    if (!groupId) return;
    let active = true;
    fetchGroupData(groupId, isOwner)
      .then((loaded) => {
        if (!active) return;
        setMembers(loaded.members);
        setInvites(loaded.invites);
      })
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
    <Screen title="Group">
      <View style={styles.identity}>
        <GroupBadge emoji={group.emoji} color={group.color} size={64} />
        <ThemedText type="subtitle" style={styles.groupName}>
          {group.name}
        </ThemedText>
      </View>

      <Card title={members.length === 1 ? '1 member' : `${members.length} members`}>
        {members.map((member) => (
          <View key={member.user_id} style={styles.memberRow}>
            <ThemedText>
              {member.name ?? 'New member'}
              {member.user_id === session?.user.id ? ' (you)' : ''}
            </ThemedText>
            {member.role === 'owner' ? (
              <ThemedText type="small" themeColor="textSecondary">
                Owner
              </ThemedText>
            ) : null}
          </View>
        ))}
      </Card>

      {isOwner ? (
        <Card title="Invite friends">
          <ThemedText type="small" themeColor="textSecondary">
            Each link works for 7 days and up to 10 people. For your safety a link is only shown once, so
            share it right away. You can cancel it any time.
          </ThemedText>
          {newLink ? (
            <>
              <ThemedText type="code" selectable>
                {newLink}
              </ThemedText>
              <Button title="Share link again" variant="secondary" onPress={() => shareLink(newLink)} />
            </>
          ) : null}
          {shareNote ? (
            <ThemedText type="small" themeColor="textSecondary">
              {shareNote}
            </ThemedText>
          ) : null}
          <Button title="Create invite link" onPress={createInvite} busy={busy} color={group.color} />
          {invites.map((invite) => (
            <View key={invite.id} style={styles.inviteRow}>
              <ThemedText type="small" themeColor="textSecondary" style={styles.inviteText}>
                Link used {invite.uses} of {invite.max_uses} · expires{' '}
                {new Date(invite.expires_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
              </ThemedText>
              <Button title="Cancel" variant="danger" onPress={() => revoke(invite.id)} />
            </View>
          ))}
        </Card>
      ) : (
        <Card title="Invite friends">
          <ThemedText type="small" themeColor="textSecondary">
            Ask the group owner for an invite link.
          </ThemedText>
        </Card>
      )}

      <ErrorText>{error}</ErrorText>

      <UpiIdCard />

      <Card title="You">
        <ThemedText type="small" themeColor="textSecondary">
          Signed in as {profile?.name} ({session?.user.email})
        </ThemedText>
        <Button title="Sign out" variant="secondary" onPress={() => supabase.auth.signOut()} />
        {!isOwner ? (
          <Button title={confirmLeave ? 'Tap again to leave the group' : 'Leave group'} variant="danger" onPress={leave} />
        ) : null}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  groupName: { flex: 1 },
  memberRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  inviteRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  inviteText: { flex: 1 },
});

async function fetchGroupData(groupId: string, isOwner: boolean): Promise<{ members: Member[]; invites: Invite[] }> {
  const { data: rows, error } = await supabase
    .from('memberships')
    .select('user_id, role')
    .eq('group_id', groupId)
    .is('left_at', null)
    .order('joined_at');
  if (error) throw error;

  const ids = (rows ?? []).map((row) => row.user_id as string);
  const { data: profiles } = await supabase.from('profiles').select('id, name').in('id', ids);
  const names = new Map((profiles ?? []).map((p) => [p.id as string, p.name as string]));
  const members = (rows ?? []).map((row) => ({ user_id: row.user_id, role: row.role, name: names.get(row.user_id) ?? null }));

  if (!isOwner) return { members, invites: [] };
  const { data: active } = await supabase
    .from('invites')
    .select('id, expires_at, max_uses, uses')
    .eq('group_id', groupId)
    .is('revoked_at', null)
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false });
  const invites = ((active ?? []) as Invite[]).filter((invite) => invite.uses < invite.max_uses);
  return { members, invites };
}
