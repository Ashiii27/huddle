import { loadPeople, type Person } from '@/lib/people';
import { supabase } from '@/lib/supabase';

export type TimeOption = { id: string; startsAt: Date; voters: string[] };
export type PlaceOption = { id: string; place: string; voters: string[] };
export type Plan = {
  id: string;
  title: string;
  createdBy: string;
  createdAt: Date;
  votesCloseAt: Date | null;
  /** Earliest first. */
  times: TimeOption[];
  places: PlaceOption[];
  /** Current members who have answered, including "nothing works for me". */
  answered: string[];
  confirmedTime: TimeOption | null;
  confirmedPlace: PlaceOption | null;
};
export type GroupPlans = { people: Person[]; plans: Plan[] };

const RECENT_PLANS = 30;

/** Recent plans, leaving out cancelled ones. Only current members' votes count. */
export async function loadGroupPlans(groupId: string): Promise<GroupPlans> {
  const [people, { data, error }] = await Promise.all([
    loadPeople(groupId),
    supabase
      .from('plans')
      .select(
        // plans and plan_options are linked three ways, so the one to follow has to be named.
        `id, title, created_by, created_at, votes_close_at, confirmed_time, confirmed_place,
         plan_answers (user_id),
         plan_options!plan_options_plan_id_group_id_fkey (id, starts_at, place, plan_votes (user_id))`,
      )
      .eq('group_id', groupId)
      .is('cancelled_at', null)
      .order('created_at', { ascending: false })
      .limit(RECENT_PLANS),
  ]);
  if (error) throw error;

  const active = new Set(people.filter((person) => person.active).map((person) => person.userId));
  const activeIds = (rows: { user_id: string }[]) => rows.map((row) => row.user_id).filter((id) => active.has(id));

  const plans = data.map((row): Plan => {
    const times: TimeOption[] = [];
    const places: PlaceOption[] = [];
    for (const option of row.plan_options) {
      const voters = activeIds(option.plan_votes);
      if (option.starts_at) times.push({ id: option.id, startsAt: new Date(option.starts_at), voters });
      else places.push({ id: option.id, place: option.place, voters });
    }
    times.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
    places.sort((a, b) => a.place.localeCompare(b.place));
    return {
      id: row.id,
      title: row.title,
      createdBy: row.created_by,
      createdAt: new Date(row.created_at),
      votesCloseAt: row.votes_close_at ? new Date(row.votes_close_at) : null,
      times,
      places,
      answered: activeIds(row.plan_answers),
      confirmedTime: times.find((time) => time.id === row.confirmed_time) ?? null,
      confirmedPlace: places.find((place) => place.id === row.confirmed_place) ?? null,
    };
  });
  return { people, plans };
}

/** When the plan happens, or the last time it still could. */
export function lastTime(plan: Plan): Date {
  return plan.confirmedTime?.startsAt ?? plan.times[plan.times.length - 1].startsAt;
}

export function isVotingOpen(plan: Plan, now: Date): boolean {
  return !plan.confirmedTime && lastTime(plan) > now && (!plan.votesCloseAt || plan.votesCloseAt > now);
}

/** Members who haven't said anything yet, not even "none of these work". */
export function stillToAnswer(plan: Plan, people: Person[]): Person[] {
  return people.filter((person) => person.active && !plan.answered.includes(person.userId));
}

export async function createPlan(input: {
  groupId: string;
  title: string;
  times: Date[];
  places: string[];
  votesCloseAt: Date | null;
}): Promise<string> {
  const { data, error } = await supabase.rpc('create_plan', {
    gid: input.groupId,
    what: input.title,
    times: input.times.map((time) => time.toISOString()),
    places: input.places,
    closes_at: input.votesCloseAt?.toISOString() ?? null,
  });
  if (error) throw error;
  return data as string;
}

export async function answerPlan(planId: string, optionIds: string[]): Promise<void> {
  const { error } = await supabase.rpc('answer_plan', { pid: planId, option_ids: optionIds });
  if (error) throw error;
}

export async function confirmPlan(planId: string, timeId: string, placeId: string | null): Promise<void> {
  const { error } = await supabase.rpc('confirm_plan', { pid: planId, time_option: timeId, place_option: placeId });
  if (error) throw error;
}

export async function cancelPlan(planId: string): Promise<void> {
  const { error } = await supabase.rpc('cancel_plan', { pid: planId });
  if (error) throw error;
}
