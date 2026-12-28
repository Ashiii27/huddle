import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button, ErrorText } from '@/components/form';
import { GroupBadge } from '@/components/group-identity';
import { Card, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { HUDDLE_COLOR, Spacing } from '@/constants/theme';
import { InkProvider } from '@/hooks/use-theme';
import { successHaptic } from '@/lib/haptics';
import { type InviteStatus, inviteStatusMessage, parseInviteCode } from '@/lib/invites';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';

type Preview = {
  status: InviteStatus;
  group_id: string | null;
  name: string | null;
  emoji: string | null;
  color: string | null;
  member_count: number | null;
  already_member: boolean | null;
};

/** Opened from an invite link: show which group it is, then join with one tap. */
export default function JoinScreen() {
  const params = useLocalSearchParams<{ code?: string }>();
  const code = parseInviteCode(params.code ?? '');
  const { refresh } = useSession();

  const [preview, setPreview] = useState<Preview | null>(null);
  const [loading, setLoading] = useState(code !== null);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!code) return;
    let active = true;
    supabase
      .rpc('preview_invite', { code })
      .single()
      .then(({ data, error: previewError }) => {
        if (!active) return;
        setLoading(false);
        if (previewError) setError(previewError.message);
        else setPreview(data as Preview);
      });
    return () => {
      active = false;
    };
  }, [code]);

  function goHome() {
    router.replace('/');
  }

  async function join() {
    if (!code) return;
    setJoining(true);
    setError(null);
    const { data, error: joinError } = await supabase.rpc('redeem_invite', { code }).single();
    const result = data as { status: InviteStatus; group_id: string | null } | null;
    if (joinError || !result || result.status !== 'ok') {
      setJoining(false);
      setError(joinError?.message ?? inviteStatusMessage(result?.status ?? 'invalid'));
      return;
    }
    successHaptic();
    await refresh();
    goHome();
  }

  return (
    <Screen title="Join a group" subtitle="Someone invited you to their Huddle.">
      {!code ? (
        <Card title="Invite not found">
          <ThemedText type="small" themeColor="textSecondary">
            {inviteStatusMessage('invalid')}
          </ThemedText>
        </Card>
      ) : loading ? (
        <ActivityIndicator />
      ) : preview && preview.status === 'ok' ? (
        <InkProvider color={preview.color}>
          <Card title="You're invited">
            <View style={styles.identity}>
              <GroupBadge emoji={preview.emoji ?? '🫂'} color={preview.color ?? HUDDLE_COLOR} size={56} />
              <View style={styles.identityText}>
                <ThemedText type="smallBold" style={styles.groupName}>
                  {preview.name}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {preview.member_count === 1 ? '1 member' : `${preview.member_count} members`}
                </ThemedText>
              </View>
            </View>
            <ErrorText>{error}</ErrorText>
            {preview.already_member ? (
              <Button title="You're already in. Open it" onPress={goHome} />
            ) : (
              <Button title={`Join ${preview.name}`} onPress={join} busy={joining} />
            )}
          </Card>
        </InkProvider>
      ) : (
        <Card title="Can't use this invite">
          <ThemedText type="small" themeColor="textSecondary">
            {preview ? inviteStatusMessage(preview.status) : error}
          </ThemedText>
        </Card>
      )}
      <Button title="Not now" variant="secondary" onPress={goHome} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  identityText: { flex: 1 },
  groupName: { fontSize: 18, lineHeight: 24 },
});
