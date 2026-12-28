import { supabase } from '@/lib/supabase';
import { newFileName, readFile } from '@/lib/uploads';

/** Something expo-image can show. The key lets phones reuse a downloaded copy. */
export type Picture = { uri: string; cacheKey: string };

/** Pictures are shown small, so they're stored small. */
export const AVATAR_SIDE = 400;
const LINK_SECONDS = 60 * 60;
/** Links are reused until shortly before they stop working. */
const REUSE_MS = 50 * 60 * 1000;
const known = new Map<string, { picture: Picture; until: number }>();

/**
 * Private links for these files. Nearly every screen shows people, so links are remembered instead of
 * asking each time. A missing picture shows as an initial, so a failure here never breaks a screen.
 */
export async function loadAvatars(paths: string[], now = Date.now()): Promise<Map<string, Picture>> {
  const missing = paths.filter((path) => (known.get(path)?.until ?? 0) <= now);
  if (missing.length > 0) {
    const { data } = await supabase.storage.from('avatars').createSignedUrls(missing, LINK_SECONDS);
    for (const link of data ?? []) {
      if (link.path && link.signedUrl) known.set(link.path, { picture: { uri: link.signedUrl, cacheKey: link.path }, until: now + REUSE_MS });
    }
  }
  const pictures = new Map<string, Picture>();
  for (const path of paths) {
    const link = known.get(path);
    if (link && link.until > now) pictures.set(path, link.picture);
  }
  return pictures;
}

/** Uploads an already shrunk picture and makes it yours. clean-photos removes the old file. */
export async function saveAvatar(me: string, uri: string): Promise<void> {
  const path = `${me}/${newFileName()}`;
  const { error: uploadError } = await supabase.storage.from('avatars').upload(path, await readFile(uri), { contentType: 'image/jpeg' });
  if (uploadError) throw new Error('Could not upload the picture. You can change it up to 10 times a day.');
  await setAvatar(me, path);
}

export function removeAvatar(me: string): Promise<void> {
  return setAvatar(me, null);
}

async function setAvatar(me: string, path: string | null): Promise<void> {
  const { error } = await supabase.from('profiles').update({ avatar_url: path }).eq('id', me);
  if (error) throw error;
}
