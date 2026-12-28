import { toReactions, type Reaction } from '@/lib/reactions';
import { supabase } from '@/lib/supabase';

/** What a comment is about: one plan, expense, post or photo. */
export type CommentTarget = { kind: 'plan' | 'expense' | 'post' | 'photo'; id: string };
export type Comment = {
  id: string;
  parentId: string | null;
  author: string;
  /** Null once deleted. */
  body: string | null;
  createdAt: Date;
  reactions: Reaction[];
};
export type Thread = Comment & { replies: Comment[] };
export type RecentComment = { id: string; author: string; body: string; createdAt: Date; target: CommentTarget; about: string };

/** The same limit the database enforces. */
export const MAX_COMMENT_LENGTH = 300;
const RECENT_COMMENTS = 10;

export async function loadComments(target: CommentTarget): Promise<Comment[]> {
  const { data, error } = await supabase
    .from('comments')
    .select('id, parent_id, author, body, created_at, reactions (emoji, user_id)')
    .eq(`${target.kind}_id`, target.id)
    .order('created_at');
  if (error) throw error;
  return data.map((row) => ({
    id: row.id,
    parentId: row.parent_id,
    author: row.author,
    body: row.body,
    createdAt: new Date(row.created_at),
    reactions: toReactions(row.reactions),
  }));
}

/** The newest comments anywhere in the group, for Home. Skips cancelled plans and deleted expenses. */
export async function loadRecentComments(groupId: string): Promise<RecentComment[]> {
  const { data, error } = await supabase
    .from('comments')
    .select('id, author, body, created_at, plan_id, expense_id, post_id, photo_id, plans (title, cancelled_at), expenses (description, deleted_at), posts (body)')
    .eq('group_id', groupId)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .limit(RECENT_COMMENTS);
  if (error) throw error;

  // Without generated types, supabase-js guesses these are lists. Each comment has at most one.
  const rows = data as unknown as {
    id: string;
    author: string;
    body: string;
    created_at: string;
    plan_id: string | null;
    expense_id: string | null;
    post_id: string | null;
    photo_id: string | null;
    plans: { title: string; cancelled_at: string | null } | null;
    expenses: { description: string; deleted_at: string | null } | null;
    posts: { body: string } | null;
  }[];
  return rows.flatMap((row): RecentComment[] => {
    const base = { id: row.id, author: row.author, body: row.body, createdAt: new Date(row.created_at) };
    if (row.plan_id && row.plans && !row.plans.cancelled_at) {
      return [{ ...base, target: { kind: 'plan', id: row.plan_id }, about: row.plans.title }];
    }
    if (row.expense_id && row.expenses && !row.expenses.deleted_at) {
      return [{ ...base, target: { kind: 'expense', id: row.expense_id }, about: row.expenses.description }];
    }
    if (row.post_id && row.posts) {
      return [{ ...base, target: { kind: 'post', id: row.post_id }, about: shorten(row.posts.body) }];
    }
    if (row.photo_id) return [{ ...base, target: { kind: 'photo', id: row.photo_id }, about: 'a photo' }];
    return [];
  });
}

/** The start of a longer text, for one-line mentions. */
export function shorten(text: string, length = 30): string {
  const line = text.replace(/\s+/g, ' ').trim();
  return line.length <= length ? line : `${line.slice(0, length).trimEnd()}…`;
}

/** Comments with their replies, oldest first. A deleted comment only stays while it has replies. */
export function toThreads(comments: Comment[]): Thread[] {
  return comments
    .filter((comment) => !comment.parentId)
    .map((comment) => ({
      ...comment,
      replies: comments.filter((reply) => reply.parentId === comment.id && reply.body !== null),
    }))
    .filter((thread) => thread.body !== null || thread.replies.length > 0);
}

export async function addComment(target: CommentTarget, body: string, replyTo: string | null): Promise<void> {
  const { error } = await supabase.rpc('add_comment', {
    words: body,
    on_plan: target.kind === 'plan' ? target.id : null,
    on_expense: target.kind === 'expense' ? target.id : null,
    on_post: target.kind === 'post' ? target.id : null,
    on_photo: target.kind === 'photo' ? target.id : null,
    reply_to: replyTo,
  });
  if (error) throw error;
}

export async function deleteComment(id: string): Promise<void> {
  const { error } = await supabase.rpc('delete_comment', { cid: id });
  if (error) throw error;
}
