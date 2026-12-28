import { loadPeople, type Person } from '@/lib/people';
import { toReactions, type Reaction, type ReactionRow } from '@/lib/reactions';
import { supabase } from '@/lib/supabase';

export type Space = { id: string; name: string; emoji: string; createdBy: string };
export type Post = { id: string; spaceId: string; author: string; body: string; createdAt: Date; comments: number; reactions: Reaction[] };
export type SpaceSummary = Space & { latest: { author: string; body: string } | null };
export type RecentPost = { id: string; author: string; body: string; createdAt: Date; spaceName: string; spaceEmoji: string };

/** The same limits the database enforces. */
export const MAX_SPACES = 12;
export const MAX_SPACE_NAME = 40;
export const MAX_POST_LENGTH = 1000;
const POSTS_SHOWN = 50;
const RECENT_POSTS = 10;

export const SPACE_IDEAS = [
  { emoji: '🌴', name: 'Trips' },
  { emoji: '🍕', name: 'Food' },
  { emoji: '😂', name: 'Memes' },
  { emoji: '🎬', name: 'Films' },
];
export const SPACE_EMOJIS = ['💬', '🌴', '🍕', '😂', '🎬', '🎮', '🏏', '📚'];

export async function loadSpaces(groupId: string): Promise<{ people: Person[]; spaces: SpaceSummary[] }> {
  const [people, { data, error }] = await Promise.all([
    loadPeople(groupId),
    supabase
      .from('spaces')
      .select('id, name, emoji, created_by, posts (author, body, created_at)')
      .eq('group_id', groupId)
      .order('created_at')
      .order('created_at', { referencedTable: 'posts', ascending: false })
      .limit(1, { referencedTable: 'posts' }),
  ]);
  if (error) throw error;
  return {
    people,
    spaces: data.map((row) => ({
      id: row.id,
      name: row.name,
      emoji: row.emoji,
      createdBy: row.created_by,
      latest: row.posts[0] ? { author: row.posts[0].author, body: row.posts[0].body } : null,
    })),
  };
}

/** Suggestions the group doesn't have yet. */
export function unusedIdeas(spaces: Space[]): typeof SPACE_IDEAS {
  const names = new Set(spaces.map((space) => space.name.toLowerCase()));
  return SPACE_IDEAS.filter((idea) => !names.has(idea.name.toLowerCase()));
}

const POST_COLUMNS = 'id, space_id, author, body, created_at, comments (count), reactions (emoji, user_id)';
type PostRow = { id: string; space_id: string; author: string; body: string; created_at: string; comments: { count: number }[]; reactions: ReactionRow[] };

function toPost(row: PostRow): Post {
  return {
    id: row.id,
    spaceId: row.space_id,
    author: row.author,
    body: row.body,
    createdAt: new Date(row.created_at),
    comments: row.comments[0]?.count ?? 0,
    reactions: toReactions(row.reactions),
  };
}

/** A space with its newest posts, or null if it was deleted. */
export async function loadSpace(
  groupId: string,
  id: string,
): Promise<{ people: Person[]; space: Space | null; posts: Post[] }> {
  const [people, space, posts] = await Promise.all([
    loadPeople(groupId),
    supabase.from('spaces').select('id, name, emoji, created_by').eq('id', id).maybeSingle(),
    supabase
      .from('posts')
      .select(POST_COLUMNS)
      .eq('space_id', id)
      .is('comments.deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(POSTS_SHOWN),
  ]);
  if (space.error) throw space.error;
  if (posts.error) throw posts.error;
  const row = space.data;
  return {
    people,
    space: row ? { id: row.id, name: row.name, emoji: row.emoji, createdBy: row.created_by } : null,
    posts: posts.data.map(toPost),
  };
}

export async function loadPost(groupId: string, id: string): Promise<{ people: Person[]; post: Post | null }> {
  const [people, { data, error }] = await Promise.all([
    loadPeople(groupId),
    supabase.from('posts').select(POST_COLUMNS).eq('id', id).maybeSingle(),
  ]);
  if (error) throw error;
  return { people, post: data ? toPost(data) : null };
}

/** The newest posts anywhere in the group, for Home. */
export async function loadRecentPosts(groupId: string): Promise<RecentPost[]> {
  const { data, error } = await supabase
    .from('posts')
    .select('id, author, body, created_at, spaces (name, emoji)')
    .eq('group_id', groupId)
    .order('created_at', { ascending: false })
    .limit(RECENT_POSTS);
  if (error) throw error;
  // Without generated types, supabase-js guesses `spaces` is a list. A post has exactly one.
  const rows = data as unknown as { id: string; author: string; body: string; created_at: string; spaces: { name: string; emoji: string } }[];
  return rows.map((row) => ({
    id: row.id,
    author: row.author,
    body: row.body,
    createdAt: new Date(row.created_at),
    spaceName: row.spaces.name,
    spaceEmoji: row.spaces.emoji,
  }));
}

export async function createSpace(groupId: string, name: string, emoji: string): Promise<void> {
  const { error } = await supabase.rpc('create_space', { gid: groupId, what: name, icon: emoji });
  if (error) throw error;
}

export async function deleteSpace(id: string): Promise<void> {
  const { error } = await supabase.rpc('delete_space', { sid: id });
  if (error) throw error;
}

export async function addPost(spaceId: string, body: string): Promise<void> {
  const { error } = await supabase.rpc('add_post', { sid: spaceId, words: body });
  if (error) throw error;
}

export async function deletePost(id: string): Promise<void> {
  const { error } = await supabase.rpc('delete_post', { pid: id });
  if (error) throw error;
}
