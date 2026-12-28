/** Sharing a plan to the group chat. The link only opens for members of the plan's group. */
import { WEB_APP_URL } from '@/lib/invites';
import { formatWhen } from '@/lib/plan-times';
import { isVotingOpen, type Plan } from '@/lib/plans';

const ID_PATTERN = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function planUrl(id: string): string {
  return `${WEB_APP_URL}/plan?id=${encodeURIComponent(id)}`;
}

/** The plan id in a `/plan?id=` link, or null for any other link. */
export function planIdFromUrl(url: string): string | null {
  const match = /\/plan\/?\?(?:[^#]*&)?id=([^&#]+)/.exec(url);
  return match && ID_PATTERN.test(match[1]) ? match[1] : null;
}

export function planMessage(plan: Plan, now: Date): string {
  const link = planUrl(plan.id);
  if (plan.confirmedTime) {
    const place = plan.confirmedPlace ? ` at ${plan.confirmedPlace.place}` : '';
    return `${plan.title} is on: ${formatWhen(plan.confirmedTime.startsAt)}${place}.\n${link}`;
  }
  return isVotingOpen(plan, now)
    ? `${plan.title}: when works for you? Tick your times here.\n${link}`
    : `${plan.title}: voting has closed. See how it went here.\n${link}`;
}

/** Opens WhatsApp with the message ready, so the person only picks the chat. */
export function whatsAppUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}
