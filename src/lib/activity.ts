/** What friends did lately, for Home. No network, so it's easy to test. */
import type { Expense } from '@/lib/expenses';
import { formatInr } from '@/lib/money';
import type { Plan } from '@/lib/plans';
import type { Settlement } from '@/lib/settlements';

export type Activity = { key: string; at: Date; text: string; planId: string | null };

const DAYS_SHOWN = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Other people's plans, expenses and payments from the last week, newest first. */
export function recentActivity(input: {
  plans: Plan[];
  expenses: Expense[];
  settlements: Settlement[];
  me: string;
  nameOf: (userId: string) => string;
  now: Date;
  limit: number;
}): Activity[] {
  const { me, nameOf, now } = input;
  const items: Activity[] = [
    ...input.plans
      .filter((plan) => plan.createdBy !== me)
      .map((plan) => ({
        key: `plan-${plan.id}`,
        at: plan.createdAt,
        text: `${nameOf(plan.createdBy)} suggested ${plan.title}`,
        planId: plan.id,
      })),
    ...input.expenses
      .filter((expense) => expense.createdBy !== me)
      .map((expense) => ({
        key: `expense-${expense.id}`,
        at: new Date(expense.createdAt),
        text: `${nameOf(expense.createdBy)} added ${expense.description} · ${formatInr(expense.amountPaise)}`,
        planId: null,
      })),
    ...input.settlements
      .filter((payment) => payment.paidBy !== me && !payment.undoneBy)
      .map((payment) => ({
        key: `payment-${payment.id}`,
        at: new Date(payment.createdAt),
        text: `${nameOf(payment.paidBy)} paid ${payment.paidTo === me ? 'you' : nameOf(payment.paidTo)} ${formatInr(payment.amountPaise)}`,
        planId: null,
      })),
  ];
  return items
    .filter((item) => now.getTime() - item.at.getTime() < DAYS_SHOWN * DAY_MS)
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, input.limit);
}
