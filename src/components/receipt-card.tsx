import { Image } from 'expo-image';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Button, ErrorText } from '@/components/form';
import { Card } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { WholePicture } from '@/components/whole-picture';
import { MinTap, Radius } from '@/constants/theme';
import { useAction } from '@/hooks/use-action';
import type { Picture } from '@/lib/avatars';
import { pickPhoto, shrinkPhoto, takePhoto } from '@/lib/photo-files';
import { removeReceipt, saveReceipt } from '@/lib/receipts';
import { useSession } from '@/lib/session';

type ReceiptCardProps = { expenseId: string; receipt: Picture | null; canChange: boolean; onChanged: () => void };

/** The bill, so nobody has to ask. Everyone sees it; whoever added or paid the expense can change it. */
export function ReceiptCard({ expenseId, receipt, canChange, onChanged }: ReceiptCardProps) {
  const { session, group } = useSession();
  const [confirming, setConfirming] = useState(false);
  const { run, busy, error } = useAction(onChanged);
  if (!session || !group || (!receipt && !canChange)) return null;

  function add(open: () => Promise<string | null>) {
    setConfirming(false);
    run(async () => {
      const uri = await open();
      if (uri) await saveReceipt({ groupId: group!.id, me: session!.user.id, expenseId, uri: await shrinkPhoto(uri) });
    });
  }

  function remove() {
    if (!confirming) return setConfirming(true);
    setConfirming(false);
    run(() => removeReceipt(expenseId));
  }

  return (
    <Card title="Receipt">
      {receipt ? <Receipt key={receipt.cacheKey} source={receipt} /> : null}
      <ErrorText>{error}</ErrorText>
      {canChange ? (
        <>
          <Button title={receipt ? 'Replace receipt' : 'Add a photo of the bill'} icon="photo_library" variant="secondary" onPress={() => add(pickPhoto)} busy={busy} />
          {/* A phone's browser offers the camera by itself. */}
          {Platform.OS === 'web' ? null : <Button title="Take a photo" icon="photo_camera" variant="secondary" onPress={() => add(takePhoto)} disabled={busy} />}
          {receipt ? (
            <Button title={confirming ? 'Tap again to remove' : 'Remove receipt'} icon="delete" variant={confirming ? 'danger' : 'secondary'} onPress={remove} disabled={busy} />
          ) : null}
        </>
      ) : null}
    </Card>
  );
}

/**
 * Starts small, in a space that's the same before and after the picture loads. If it grew by itself, the buttons
 * below would move just as somebody tapped one.
 */
function Receipt({ source }: { source: Picture }) {
  const [whole, setWhole] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={whole ? 'Make the receipt smaller' : 'Receipt. Show it full size'}
      aria-expanded={whole}
      onPress={() => setWhole(!whole)}
      style={({ pressed }) => pressed && styles.pressed}>
      {whole ? <WholePicture source={source} label="Receipt" /> : <Image source={source} style={styles.small} contentFit="contain" accessible={false} />}
      <View style={styles.hint}>
        <ThemedText type="smallBold">{whole ? 'Make it smaller' : 'Show it full size'}</ThemedText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  small: { width: '100%', height: 220, borderRadius: Radius.paper },
  hint: { minHeight: MinTap, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
});
