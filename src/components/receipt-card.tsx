import { useState } from 'react';
import { Platform } from 'react-native';

import { Button, ErrorText } from '@/components/form';
import { Card } from '@/components/screen';
import { WholePicture } from '@/components/whole-picture';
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
      {receipt ? <WholePicture key={receipt.cacheKey} source={receipt} label="Receipt" /> : null}
      <ErrorText>{error}</ErrorText>
      {canChange ? (
        <>
          <Button title={receipt ? 'Replace receipt' : 'Add a photo of the bill'} variant="secondary" onPress={() => add(pickPhoto)} busy={busy} />
          {/* A phone's browser offers the camera by itself. */}
          {Platform.OS === 'web' ? null : <Button title="Take a photo" variant="secondary" onPress={() => add(takePhoto)} disabled={busy} />}
          {receipt ? (
            <Button title={confirming ? 'Tap again to remove' : 'Remove receipt'} variant="secondary" onPress={remove} disabled={busy} />
          ) : null}
        </>
      ) : null}
    </Card>
  );
}
