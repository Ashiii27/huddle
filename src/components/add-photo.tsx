import { Image } from 'expo-image';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Button, ErrorText, TextField } from '@/components/form';
import { Spacing } from '@/constants/theme';
import { useAction } from '@/hooks/use-action';
import { pickPhoto, shrinkPhoto, takePhoto } from '@/lib/photo-files';
import { MAX_CAPTION, sharePhoto } from '@/lib/photos';
import { useSession } from '@/lib/session';

/** Choose or take a photo, look at it, caption it, share it. With a plan, it's kept; without, it lasts 24 hours. */
export function AddPhoto({ planId, onShared }: { planId?: string; onShared: () => void }) {
  const { session, group } = useSession();
  const { run, busy, error } = useAction(() => {});
  const [draft, setDraft] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  if (!group || !session) return null;

  function choose(open: () => Promise<string | null>) {
    run(async () => {
      const uri = await open();
      if (uri) setDraft(await shrinkPhoto(uri));
    });
  }

  function share(uri: string) {
    run(async () => {
      await sharePhoto({ groupId: group!.id, me: session!.user.id, uri, caption, planId });
      close();
      onShared();
    });
  }

  function close() {
    setDraft(null);
    setCaption('');
  }

  return (
    <View style={styles.stack}>
      {draft ? (
        <>
          <Image source={draft} style={styles.preview} contentFit="contain" accessibilityLabel="The photo you chose" />
          <TextField label="Caption (optional)" value={caption} onChangeText={setCaption} placeholder="Guess where" maxLength={MAX_CAPTION} />
          <Button title={planId ? 'Add to this plan' : 'Share for 24 hours'} onPress={() => share(draft)} busy={busy} color={group.color} />
          <Button title="Never mind" variant="secondary" onPress={close} disabled={busy} />
        </>
      ) : (
        <>
          <Button title="Add a photo" variant="secondary" onPress={() => choose(pickPhoto)} busy={busy} />
          {/* A phone's browser offers the camera by itself. */}
          {Platform.OS === 'web' ? null : <Button title="Take a photo" variant="secondary" onPress={() => choose(takePhoto)} disabled={busy} />}
        </>
      )}
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: Spacing.two },
  preview: { width: '100%', height: 280, borderRadius: Spacing.two },
});
