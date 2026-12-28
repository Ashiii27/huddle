import { loadPeople, type Person } from '@/lib/people';
import { formatTime } from '@/lib/plan-times';
import { toReactions, type Reaction } from '@/lib/reactions';
import { supabase } from '@/lib/supabase';

export type Status = {
  id: string;
  userId: string;
  emoji: string;
  words: string | null;
  /** An invitation others can say "I'm in" to, not only a mood. */
  joinable: boolean;
  endsAt: Date;
  joined: string[];
  reactions: Reaction[];
};
export type GroupStatuses = { people: Person[]; statuses: Status[] };
export type Preset = { emoji: string; words: string };

/** The same limit the database enforces. */
export const MAX_STATUS_LENGTH = 60;
const INVITE_HOURS = 3;
const MOOD_HOURS = 24;

/** Things friends can join. One tap sets them. */
export const INVITES: Preset[] = [
  { emoji: '😎', words: "I'm free" },
  { emoji: '☕', words: 'Up for chai' },
  { emoji: '🎮', words: 'Gaming' },
];
export const MOODS = ['😄', '🥳', '😌', '😴', '😩', '🤒', '📚', '💼'] as const;

/** Current statuses of current members, soonest to end first. */
export async function loadGroupStatuses(groupId: string): Promise<GroupStatuses> {
  const [people, { data, error }] = await Promise.all([
    loadPeople(groupId),
    supabase
      .from('statuses')
      .select('id, user_id, emoji, words, joinable, ends_at, status_joins (user_id), reactions (emoji, user_id)')
      .eq('group_id', groupId)
      .order('ends_at'),
  ]);
  if (error) throw error;

  const active = new Set(people.filter((person) => person.active).map((person) => person.userId));
  return {
    people,
    statuses: data
      .filter((row) => active.has(row.user_id))
      .map((row) => ({
        id: row.id,
        userId: row.user_id,
        emoji: row.emoji,
        words: row.words,
        joinable: row.joinable,
        endsAt: new Date(row.ends_at),
        joined: row.status_joins.map((join) => join.user_id as string).filter((id) => active.has(id)),
        reactions: toReactions(row.reactions),
      })),
  };
}

/** Splits out mine and drops any that ended while the screen was open. Things to join come first. */
export function sortStatuses(statuses: Status[], me: string, now: Date): { mine: Status | null; friends: Status[] } {
  const current = statuses.filter((status) => status.endsAt > now);
  return {
    mine: current.find((status) => status.userId === me) ?? null,
    friends: current.filter((status) => status.userId !== me).sort((a, b) => Number(b.joinable) - Number(a.joinable)),
  };
}

/** A status lasts a day at most, so it ends either today or tomorrow. */
export function untilText(endsAt: Date, now: Date): string {
  return `until ${formatTime(endsAt)}${endsAt.getDate() === now.getDate() ? '' : ' tomorrow'}`;
}

/** "Dev is in", "Dev and Asha are in", "Dev, Asha and Ravi are in", "You're in", or null for nobody. */
export function joinedText(joined: string[], me: string, nameOf: (userId: string) => string): string | null {
  const names = [...(joined.includes(me) ? ['You'] : []), ...joined.filter((id) => id !== me).map(nameOf)];
  if (names.length === 0) return null;
  if (names.length === 1) return names[0] === 'You' ? "You're in" : `${names[0]} is in`;
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]} are in`;
}

async function setStatus(groupId: string, emoji: string, words: string, joinable: boolean, hours: number): Promise<void> {
  const { error } = await supabase.rpc('set_status', { gid: groupId, icon: emoji, what: words, can_join: joinable, hours });
  if (error) throw error;
}

export function setInvite(groupId: string, preset: Preset): Promise<void> {
  return setStatus(groupId, preset.emoji, preset.words, true, INVITE_HOURS);
}

export function setMood(groupId: string, emoji: string, words: string): Promise<void> {
  return setStatus(groupId, emoji, words, false, MOOD_HOURS);
}

export async function clearStatus(groupId: string): Promise<void> {
  const { error } = await supabase.rpc('clear_status', { gid: groupId });
  if (error) throw error;
}

export async function joinStatus(statusId: string, joining: boolean): Promise<void> {
  const { error } = await supabase.rpc('join_status', { sid: statusId, joining });
  if (error) throw error;
}
