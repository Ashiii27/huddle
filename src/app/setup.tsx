import { useState } from 'react';

import { Button, ErrorText, TextField } from '@/components/form';
import { Card, Screen, Tear } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';

/** First run: the name friends will see. Only people in your groups can see your profile. */
export default function SetupScreen() {
  const { session, refresh, signOut } = useSession();
  // Google sign-in brings a name with it; start from that.
  const [name, setName] = useState<string>(
    (session?.user.user_metadata?.full_name as string | undefined)?.slice(0, 60) ??
      (session?.user.user_metadata?.name as string | undefined)?.slice(0, 60) ??
      '',
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const trimmed = name.trim();

  async function save() {
    if (!session) return;
    setBusy(true);
    setError(null);
    const { error: saveError } = await supabase.from('profiles').upsert({ id: session.user.id, name: trimmed });
    if (saveError) {
      setBusy(false);
      setError(saveError.message);
      return;
    }
    await refresh();
  }

  return (
    <Screen title="Hello!" subtitle="What do your friends call you?">
      <Card>
        <TextField
          label="Your name"
          value={name}
          onChangeText={setName}
          placeholder="Ash"
          autoComplete="name"
          maxLength={60}
          returnKeyType="done"
          onSubmitEditing={() => trimmed && save()}
        />
        <ThemedText type="small">Only people in your groups can see it.</ThemedText>
        <Tear />
        <ErrorText>{error}</ErrorText>
        <Button title="Continue" onPress={save} busy={busy} disabled={trimmed.length === 0} />
      </Card>
      <Button title="Sign out" variant="secondary" onPress={signOut} />
    </Screen>
  );
}
