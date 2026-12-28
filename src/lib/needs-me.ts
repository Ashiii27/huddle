/** What's waiting for me, most urgent first, for the pile on Home. No network, so it's easy to test. */
import type { Payment } from '@/lib/money';
import type { Nudge } from '@/lib/nudges';
import { isVotingOpen, type Plan } from '@/lib/plans';
import { isPollOpen, myChoice, type Poll } from '@/lib/polls';

export type Need =
  /** `nudger` is who asked me to hurry up, if anyone. */
  | { kind: 'plan'; key: string; plan: Plan; nudger: string | null }
  | { kind: 'owe'; key: string; payments: Payment[]; askers: string[] }
  | { kind: 'poll'; key: string; poll: Poll };

export function needsMe(input: {
  plans: Plan[];
  polls: Poll[];
  /** What I'd pay to settle up. */
  payments: Payment[];
  nudges: Nudge[];
  /** People waiting for me to pay them back. */
  askers: string[];
  /** Polls I've just voted on here. They stay, so I can see the result. */
  votedHere: string[];
  me: string;
  now: Date;
}): Need[] {
  const { me, now } = input;
  const plans = input.plans
    .filter((plan) => isVotingOpen(plan, now) && !plan.answered.includes(me))
    .map((plan): Need => ({
      kind: 'plan',
      key: `plan-${plan.id}`,
      plan,
      nudger: input.nudges.find((nudge) => nudge.planId === plan.id && nudge.to === me)?.from ?? null,
    }));
  const owe: Need[] = input.payments.length > 0 ? [{ kind: 'owe', key: 'owe', payments: input.payments, askers: input.askers }] : [];
  const polls = input.polls
    .filter((poll) => input.votedHere.includes(poll.id) || (isPollOpen(poll, now) && !myChoice(poll, me)))
    .map((poll): Need => ({ kind: 'poll', key: `poll-${poll.id}`, poll }));

  // Someone waiting on me beats everything. Sorting keeps the order above for the rest.
  return [...plans, ...owe, ...polls].sort((a, b) => Number(isChased(b)) - Number(isChased(a)));
}

/** Whether a friend has nudged me about it. */
function isChased(need: Need): boolean {
  return need.kind === 'plan' ? need.nudger !== null : need.kind === 'owe' && need.askers.length > 0;
}
