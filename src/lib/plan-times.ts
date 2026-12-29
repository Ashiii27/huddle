/** Date and ranking helpers for the Hangout Planner. No network, so they're easy to test. */

/** The start times offered for each day, in the phone's own time zone. */
const SLOT_HOURS = [10, 13, 16, 19, 21];

/** Midnight at the start of today and the days after it. */
export function nextDays(now: Date, count: number): Date[] {
  return Array.from({ length: count }, (_, index) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + index));
}

/** The times on one day that haven't passed yet. */
export function slotsOn(day: Date, now: Date): Date[] {
  return SLOT_HOURS.map((hour) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour)).filter(
    (slot) => slot > now,
  );
}

export function formatDay(date: Date): string {
  return date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}

/** The space before am or pm doesn't break, so neither ends up alone on the next line. */
export function formatTime(date: Date): string {
  return date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\s(?=\S+$)/, '\u00a0');
}

export function formatWhen(date: Date): string {
  return `${formatDay(date)}, ${formatTime(date)}`;
}

/** The option with the most votes, or null if nobody has voted. Earlier in the list wins a tie. */
export function bestOption<T extends { voters: string[] }>(options: T[]): T | null {
  let best: T | null = null;
  for (const option of options) {
    if (option.voters.length > (best?.voters.length ?? 0)) best = option;
  }
  return best;
}
