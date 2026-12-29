import { loadPeople, type Person } from '@/lib/people';
import { supabase } from '@/lib/supabase';

export type PollOption = { id: string; label: string; voters: string[] };
export type Poll = { id: string; question: string; createdBy: string; closesAt: Date; options: PollOption[] };
export type GroupPolls = { people: Person[]; polls: Poll[] };

/** The same limits the database enforces. */
export const MAX_CHOICES = 6;
export const MAX_QUESTION_LENGTH = 120;
export const MAX_CHOICE_LENGTH = 60;
const DAYS_SHOWN = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Open polls, and ones that closed in the last week. Only current members' votes count. */
export async function loadGroupPolls(groupId: string): Promise<GroupPolls> {
  const [people, { data, error }] = await Promise.all([
    loadPeople(groupId),
    supabase
      .from('polls')
      .select('id, question, created_by, closes_at, poll_options (id, label, position, poll_votes (user_id))')
      .eq('group_id', groupId)
      .gt('closes_at', new Date(Date.now() - DAYS_SHOWN * DAY_MS).toISOString())
      .order('created_at', { ascending: false }),
  ]);
  if (error) throw error;

  const active = new Set(people.filter((person) => person.active).map((person) => person.userId));
  return {
    people,
    polls: data.map((row) => ({
      id: row.id,
      question: row.question,
      createdBy: row.created_by,
      closesAt: new Date(row.closes_at),
      options: [...row.poll_options]
        .sort((a, b) => a.position - b.position)
        .map((option) => ({
          id: option.id,
          label: option.label,
          voters: option.poll_votes.map((vote) => vote.user_id as string).filter((id) => active.has(id)),
        })),
    })),
  };
}

export function isPollOpen(poll: Poll, now: Date): boolean {
  return poll.closesAt > now;
}

/** The choice I voted for, if any. */
export function myChoice(poll: Poll, me: string): string | null {
  return poll.options.find((option) => option.voters.includes(me))?.id ?? null;
}

/** The labels with the most votes: several on a tie, none if nobody voted. */
export function winners(poll: Poll): string[] {
  const most = Math.max(...poll.options.map((option) => option.voters.length));
  return most === 0 ? [] : poll.options.filter((option) => option.voters.length === most).map((option) => option.label);
}

/** The poll as it will be once my vote is saved. */
export function withMyVote(poll: Poll, me: string, optionId: string | null): Poll {
  if (myChoice(poll, me) === optionId) return poll;
  const options = poll.options.map((option) => {
    const others = option.voters.filter((voter) => voter !== me);
    return { ...option, voters: option.id === optionId ? [...others, me] : others };
  });
  return { ...poll, options };
}

export async function createPoll(input: { groupId: string; question: string; choices: string[]; days: number }): Promise<void> {
  const { error } = await supabase.rpc('create_poll', {
    gid: input.groupId,
    what: input.question,
    choices: input.choices,
    days: input.days,
  });
  if (error) throw error;
}

export async function votePoll(pollId: string, optionId: string | null): Promise<void> {
  const { error } = await supabase.rpc('vote_poll', { pid: pollId, choice: optionId });
  if (error) throw error;
}

export async function deletePoll(pollId: string): Promise<void> {
  const { error } = await supabase.rpc('delete_poll', { pid: pollId });
  if (error) throw error;
}
