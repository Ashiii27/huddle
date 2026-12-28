import type { Picture } from '@/lib/avatars';
import { supabase } from '@/lib/supabase';
import { newFileName, readFile } from '@/lib/uploads';

const LINK_SECONDS = 60 * 60;

/** A private link to the photo, or null if there's none or it can't be opened. */
export async function loadReceipt(path: string | null): Promise<Picture | null> {
  if (!path) return null;
  const { data } = await supabase.storage.from('receipts').createSignedUrls([path], LINK_SECONDS);
  const uri = data?.[0]?.signedUrl;
  return uri ? { uri, cacheKey: path } : null;
}

/** Uploads an already shrunk photo, then attaches it, replacing any other. clean-photos removes the old file. */
export async function saveReceipt(input: { groupId: string; me: string; expenseId: string; uri: string }): Promise<void> {
  const path = `${input.groupId}/${input.me}/${newFileName()}`;
  const { error } = await supabase.storage.from('receipts').upload(path, await readFile(input.uri), { contentType: 'image/jpeg' });
  if (error) throw new Error('Could not upload the receipt. You can add up to 30 a day.');
  await setReceipt(input.expenseId, path);
}

export function removeReceipt(expenseId: string): Promise<void> {
  return setReceipt(expenseId, null);
}

async function setReceipt(expenseId: string, path: string | null): Promise<void> {
  const { error } = await supabase.rpc('set_receipt', { eid: expenseId, file: path });
  if (error) throw error;
}
