import { loadPeople, type Person } from '@/lib/people';
import { toReactions, type Reaction, type ReactionRow } from '@/lib/reactions';
import { supabase } from '@/lib/supabase';

export type Photo = {
  id: string;
  author: string;
  caption: string | null;
  createdAt: Date;
  expiresAt: Date;
  /** A private link that works for an hour. Null if the file can't be opened. */
  url: string | null;
  comments: number;
  reactions: Reaction[];
};

/** The same limit the database enforces. */
export const MAX_CAPTION = 140;
const LINK_SECONDS = 60 * 60;
const HOUR_MS = 60 * 60 * 1000;

const COLUMNS = 'id, author, path, caption, created_at, expires_at, comments (count), reactions (emoji, user_id)';
type PhotoRow = {
  id: string;
  author: string;
  path: string;
  caption: string | null;
  created_at: string;
  expires_at: string;
  comments: { count: number }[];
  reactions: ReactionRow[];
};

async function withLinks(rows: PhotoRow[]): Promise<Photo[]> {
  if (rows.length === 0) return [];
  const { data: links, error } = await supabase.storage.from('photos').createSignedUrls(
    rows.map((row) => row.path),
    LINK_SECONDS,
  );
  if (error) throw error;
  const urls = new Map(links.map((link) => [link.path, link.signedUrl]));
  return rows.map((row) => ({
    id: row.id,
    author: row.author,
    caption: row.caption,
    createdAt: new Date(row.created_at),
    expiresAt: new Date(row.expires_at),
    url: urls.get(row.path) || null,
    comments: row.comments[0]?.count ?? 0,
    reactions: toReactions(row.reactions),
  }));
}

/** Everything from the last 24 hours, newest first. */
export async function loadPhotos(groupId: string): Promise<{ people: Person[]; photos: Photo[] }> {
  const [people, { data, error }] = await Promise.all([
    loadPeople(groupId),
    supabase
      .from('photos')
      .select(COLUMNS)
      .eq('group_id', groupId)
      .is('comments.deleted_at', null)
      .order('created_at', { ascending: false }),
  ]);
  if (error) throw error;
  return { people, photos: await withLinks(data) };
}

export async function loadPhoto(groupId: string, id: string): Promise<{ people: Person[]; photo: Photo | null }> {
  const [people, { data, error }] = await Promise.all([
    loadPeople(groupId),
    supabase.from('photos').select(COLUMNS).eq('id', id).is('comments.deleted_at', null).maybeSingle(),
  ]);
  if (error) throw error;
  return { people, photo: data ? (await withLinks([data]))[0] : null };
}

export type RecentPhoto = { id: string; author: string; caption: string | null; createdAt: Date };

/** For Home, which mentions photos without loading them. */
export async function loadRecentPhotos(groupId: string): Promise<RecentPhoto[]> {
  const { data, error } = await supabase
    .from('photos')
    .select('id, author, caption, created_at')
    .eq('group_id', groupId)
    .order('created_at', { ascending: false })
    .limit(10);
  if (error) throw error;
  return data.map((row) => ({ id: row.id, author: row.author, caption: row.caption, createdAt: new Date(row.created_at) }));
}

/** "23 h left", "40 min left". */
export function timeLeft(expiresAt: Date, now: Date): string {
  const left = expiresAt.getTime() - now.getTime();
  return left >= HOUR_MS ? `${Math.floor(left / HOUR_MS)} h left` : `${Math.max(1, Math.ceil(left / 60_000))} min left`;
}

/** Uploads an already shrunk photo, then shows it to the group. If the second step fails, clean-photos removes the file. */
export async function sharePhoto(input: { groupId: string; me: string; uri: string; caption: string }): Promise<void> {
  const file = await (await fetch(input.uri)).arrayBuffer();
  // Only has to be unique within your own folder. Privacy comes from the bucket's rules, not the name.
  const name = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12).padEnd(10, '0')}`;
  const path = `${input.groupId}/${input.me}/${name}.jpg`;
  const { error: uploadError } = await supabase.storage.from('photos').upload(path, file, { contentType: 'image/jpeg' });
  if (uploadError) throw new Error('Could not upload the photo. You can share up to 30 a day.');
  const { error } = await supabase.rpc('add_photo', { gid: input.groupId, file: path, words: input.caption });
  if (error) throw error;
}

export async function deletePhoto(id: string): Promise<void> {
  const { error } = await supabase.rpc('delete_photo', { pid: id });
  if (error) throw error;
}
