import { loadPeople, type Person } from '@/lib/people';
import { toReactions, type Reaction, type ReactionRow } from '@/lib/reactions';
import { supabase } from '@/lib/supabase';
import { newFileName, readFile } from '@/lib/uploads';

export type Photo = {
  id: string;
  author: string;
  caption: string | null;
  createdAt: Date;
  /** Null once it's kept. */
  expiresAt: Date | null;
  /** A private link that works for an hour, or null if the file can't be opened. The key lets phones reuse a downloaded copy. */
  source: { uri: string; cacheKey: string } | null;
  comments: number;
  reactions: Reaction[];
};

/** The same limit the database enforces. */
export const MAX_CAPTION = 140;
const LINK_SECONDS = 60 * 60;
const HOUR_MS = 60 * 60 * 1000;
/** How many photos the Memory Wall loads at a time. */
export const WALL_PAGE = 24;
const KEPT = 'infinity';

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

/** Three to a row, with any left over first and larger, so the wall never ends in a gap. */
export function gridRows<T>(items: T[]): T[][] {
  const first = items.length % 3 || 3;
  const rows = items.length > 0 ? [items.slice(0, first)] : [];
  for (let at = first; at < items.length; at += 3) rows.push(items.slice(at, at + 3));
  return rows;
}

function toSource(id: string, uri: string | null | undefined): Photo['source'] {
  return uri ? { uri, cacheKey: id } : null;
}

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
    expiresAt: row.expires_at === KEPT ? null : new Date(row.expires_at),
    source: toSource(row.id, urls.get(row.path)),
    comments: row.comments[0]?.count ?? 0,
    reactions: toReactions(row.reactions),
  }));
}

/** Everything from the last 24 hours, newest first, kept or not. */
export async function loadPhotos(groupId: string): Promise<{ people: Person[]; photos: Photo[] }> {
  const [people, { data, error }] = await Promise.all([
    loadPeople(groupId),
    supabase
      .from('photos')
      .select(COLUMNS)
      .eq('group_id', groupId)
      .is('plan_id', null)
      .gt('created_at', new Date(Date.now() - 24 * HOUR_MS).toISOString())
      .is('comments.deleted_at', null)
      .order('created_at', { ascending: false }),
  ]);
  if (error) throw error;
  return { people, photos: await withLinks(data) };
}

/** The Memory Wall, newest first. */
export async function loadKeptPhotos(groupId: string, limit: number): Promise<{ people: Person[]; photos: Photo[] }> {
  const [people, { data, error }] = await Promise.all([
    loadPeople(groupId),
    supabase
      .from('photos')
      .select(COLUMNS)
      .eq('group_id', groupId)
      .eq('expires_at', KEPT)
      .order('created_at', { ascending: false })
      .limit(limit),
  ]);
  if (error) throw error;
  return { people, photos: await withLinks(data) };
}

/** One plan's photos, in the order they were added. */
export async function loadPlanPhotos(planId: string): Promise<Photo[]> {
  const { data, error } = await supabase.from('photos').select(COLUMNS).eq('plan_id', planId).order('created_at');
  if (error) throw error;
  return withLinks(data);
}

/** Splits photos into months, keeping their order. "December 2026". */
export function byMonth(photos: Photo[]): { month: string; photos: Photo[] }[] {
  const months: { month: string; photos: Photo[] }[] = [];
  for (const photo of photos) {
    const month = photo.createdAt.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    const last = months[months.length - 1];
    if (last?.month === month) last.photos.push(photo);
    else months.push({ month, photos: [photo] });
  }
  return months;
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

/** "23 h left", "40 min left", or "Kept". */
export function timeLeft(expiresAt: Date | null, now: Date): string {
  if (!expiresAt) return 'Kept';
  const left = expiresAt.getTime() - now.getTime();
  return left >= HOUR_MS ? `${Math.floor(left / HOUR_MS)} h left` : `${Math.max(1, Math.ceil(left / 60_000))} min left`;
}

/** Uploads an already shrunk photo, then shows it to the group for 24 hours, or for good on a plan. If the second step fails, clean-photos removes the file. */
export async function sharePhoto(input: { groupId: string; me: string; uri: string; caption: string; planId?: string }): Promise<void> {
  const file = await readFile(input.uri);
  const path = `${input.groupId}/${input.me}/${newFileName()}`;
  const { error: uploadError } = await supabase.storage.from('photos').upload(path, file, { contentType: 'image/jpeg' });
  if (uploadError) throw new Error('Could not upload the photo. You can share up to 30 a day.');
  const { error } = await supabase.rpc('add_photo', {
    gid: input.groupId,
    file: path,
    words: input.caption,
    on_plan: input.planId ?? null,
  });
  if (error) throw error;
}

/** Puts your own photo on the Memory Wall. */
export async function keepPhoto(id: string): Promise<void> {
  const { error } = await supabase.rpc('keep_photo', { pid: id });
  if (error) throw error;
}

export async function deletePhoto(id: string): Promise<void> {
  const { error } = await supabase.rpc('delete_photo', { pid: id });
  if (error) throw error;
}
