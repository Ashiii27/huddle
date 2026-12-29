import { supabase } from '@/lib/supabase';

/** The same six the database allows. */
export const REACTIONS = ['❤️', '😂', '🔥', '👍', '😮', '😢'];

export type Reaction = { emoji: string; userId: string };
export type ReactionTarget = { kind: 'post' | 'comment' | 'status' | 'photo'; id: string };
export type ReactionRow = { emoji: string; user_id: string };

export function toReactions(rows: ReactionRow[]): Reaction[] {
  return rows.map((row) => ({ emoji: row.emoji, userId: row.user_id }));
}

/** The reactions as they will be once mine is saved. Changing mine keeps its place, so nothing jumps. */
export function withMyReaction(reactions: Reaction[], me: string | undefined, emoji: string | null): Reaction[] {
  const mine = reactions.find((reaction) => reaction.userId === me);
  if (!me || (mine?.emoji ?? null) === emoji) return reactions;
  if (emoji === null) return reactions.filter((reaction) => reaction !== mine);
  return mine ? reactions.map((reaction) => (reaction === mine ? { ...mine, emoji } : reaction)) : [...reactions, { userId: me, emoji }];
}

/** Who used each emoji, in the picker's order, leaving out unused ones. */
export function groupReactions(reactions: Reaction[]): { emoji: string; users: string[] }[] {
  return REACTIONS.map((emoji) => ({
    emoji,
    users: reactions.filter((reaction) => reaction.emoji === emoji).map((reaction) => reaction.userId),
  })).filter((group) => group.users.length > 0);
}

/** "❤️ 2 😂 1", or nothing. */
export function reactionSummary(reactions: Reaction[]): string {
  return groupReactions(reactions)
    .map((group) => `${group.emoji} ${group.users.length}`)
    .join(' ');
}

/** A null emoji takes yours back. */
export async function react(target: ReactionTarget, emoji: string | null): Promise<void> {
  const { error } = await supabase.rpc('react', { icon: emoji, [`on_${target.kind}`]: target.id });
  if (error) throw error;
}
