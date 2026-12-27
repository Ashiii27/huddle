import { useState } from 'react';

import { Button, ErrorText, TextField } from '@/components/form';
import { Card } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { isUpiId } from '@/lib/money';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';

/** Your UPI ID, so friends can pay you from the Money tab. Saving it empty removes it. */
export function UpiIdCard() {
  const { profile, refresh } = useSession();
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!profile) return null;

  const saved = profile.upi_id ?? '';
  const value = draft ?? saved;
  const trimmed = value.trim();
  const valid = trimmed === '' || isUpiId(trimmed);

  async function save() {
    if (!profile || !valid) return;
    setBusy(true);
    setError(null);
    const { error: saveError } = await supabase
      .from('profiles')
      .update({ upi_id: trimmed === '' ? null : trimmed })
      .eq('id', profile.id);
    if (saveError) {
      setError(saveError.message);
    } else {
      await refresh();
      setDraft(null);
    }
    setBusy(false);
  }

  return (
    <Card title="Getting paid">
      <TextField
        label="Your UPI ID"
        value={value}
        onChangeText={setDraft}
        placeholder="name@okhdfc"
        autoCapitalize="none"
        autoCorrect={false}
        inputMode="email"
      />
      <ThemedText type="small" themeColor="textSecondary">
        Friends use it to pay you. Only people in your groups can see it.
      </ThemedText>
      <ErrorText>{valid ? error : 'A UPI ID looks like name@okhdfc.'}</ErrorText>
      {trimmed !== saved ? <Button title="Save UPI ID" variant="secondary" onPress={save} busy={busy} disabled={!valid} /> : null}
    </Card>
  );
}
