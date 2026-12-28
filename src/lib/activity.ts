/** What friends did lately, for Home. No network, so it's easy to test. */
import { shorten, type CommentTarget, type RecentComment } from '@/lib/comments';
import type { Expense } from '@/lib/expenses';
import { formatInr } from '@/lib/money';
import type { RecentPhoto } from '@/lib/photos';
import type { Plan } from '@/lib/plans';
import type { Settlement } from '@/lib/settlements';
import type { RecentPost } from '@/lib/spaces';

export type Activity = { key: string; at: Date; who: string; text: string; target: CommentTarget | null };

const DAYS_SHOWN = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Other people's plans, expenses, payments, comments, posts and photos from the last week, newest first. */
export function recentActivity(input: {
  plans: Plan[];
  expenses: Expense[];
  settlements: Settlement[];
  comments: RecentComment[];
  posts: RecentPost[];
  photos: RecentPhoto[];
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
        who: plan.createdBy,
        at: plan.createdAt,
        text: `${nameOf(plan.createdBy)} suggested ${plan.title}`,
        target: { kind: 'plan' as const, id: plan.id },
      })),
    ...input.expenses
      .filter((expense) => expense.createdBy !== me)
      .map((expense) => ({
        key: `expense-${expense.id}`,
        who: expense.createdBy,
        at: new Date(expense.createdAt),
        text: `${nameOf(expense.createdBy)} added ${expense.description} · ${formatInr(expense.amountPaise)}`,
        target: { kind: 'expense' as const, id: expense.id },
      })),
    ...input.settlements
      .filter((payment) => payment.paidBy !== me && !payment.undoneBy)
      .map((payment) => ({
        key: `payment-${payment.id}`,
        who: payment.paidBy,
        at: new Date(payment.createdAt),
        text: `${nameOf(payment.paidBy)} paid ${payment.paidTo === me ? 'you' : nameOf(payment.paidTo)} ${formatInr(payment.amountPaise)}`,
        target: null,
      })),
    ...input.comments
      .filter((comment) => comment.author !== me)
      .map((comment) => ({
        key: `comment-${comment.id}`,
        who: comment.author,
        at: comment.createdAt,
        text: `${nameOf(comment.author)} on ${comment.about}: ${comment.body}`,
        target: comment.target,
      })),
    ...input.posts
      .filter((post) => post.author !== me)
      .map((post) => ({
        key: `post-${post.id}`,
        who: post.author,
        at: post.createdAt,
        text: `${nameOf(post.author)} in ${post.spaceEmoji} ${post.spaceName}: ${shorten(post.body, 80)}`,
        target: { kind: 'post' as const, id: post.id },
      })),
    ...input.photos
      .filter((photo) => photo.author !== me)
      .map((photo) => ({
        key: `photo-${photo.id}`,
        who: photo.author,
        at: photo.createdAt,
        text: `${nameOf(photo.author)} shared a photo${photo.caption ? `: ${shorten(photo.caption, 80)}` : ''}`,
        target: { kind: 'photo' as const, id: photo.id },
      })),
  ];
  return items
    .filter((item) => now.getTime() - item.at.getTime() < DAYS_SHOWN * DAY_MS)
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, input.limit);
}
