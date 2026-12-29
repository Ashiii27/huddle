import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { Button, ErrorText } from '@/components/form';
import { Invitation } from '@/components/invitation';
import { Loading } from '@/components/loading';
import { Card, Screen, Tear } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { HUDDLE_COLOR } from '@/constants/theme';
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

  const canJoin = preview?.status === 'ok';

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
    <Screen title={canJoin ? "You're invited" : 'Your invite'} subtitle={canJoin ? 'A friend wants you in their group.' : undefined}>
      {loading ? <Loading slips={1} /> : null}
      {canJoin ? (
        <InkProvider color={preview.color}>
          <Invitation
            emoji={preview.emoji ?? '🫂'}
            color={preview.color ?? HUDDLE_COLOR}
            name={preview.name ?? 'Your friends'}
            line={preview.member_count === 1 ? '1 friend is in' : `${preview.member_count} friends are in`}>
            <ThemedText>Plans, bills and photos for just the people in it. Nobody else can find it or look inside.</ThemedText>
            <Tear />
            <ErrorText>{error}</ErrorText>
            {preview.already_member ? (
              <Button title="You're already in. Open it" onPress={goHome} />
            ) : (
              <Button title={`Join ${preview.name}`} onPress={join} busy={joining} />
            )}
          </Invitation>
        </InkProvider>
      ) : null}
      {!loading && !canJoin ? (
        <Card>
          <ThemedText type="headline" accessibilityRole="header">
            {code && !preview ? "Couldn't open it" : "This link doesn't work"}
          </ThemedText>
          {code && !preview ? <ErrorText>{error}</ErrorText> : <ThemedText>{inviteStatusMessage(preview?.status ?? 'invalid')}</ThemedText>}
        </Card>
      ) : null}
      <Button title="Not now" variant="secondary" onPress={goHome} disabled={joining} />
    </Screen>
  );
}
