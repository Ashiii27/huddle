import type { Row, Tables } from '@/lib/demo';

/** You, in the demo. */
export const DEMO_USER = 'demo-you';
const GROUP = 'demo-group';
const ASHA = 'demo-asha';
const DEV = 'demo-dev';
const RAVI = 'demo-ravi';
const MEERA = 'demo-meera';
const EVERYONE = [DEMO_USER, ASHA, DEV, RAVI, MEERA];

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/** Written as Base64, because Android can't show a picture inside a link any other way. Plain letters only. */
function drawing(svg: string): string {
  return `data:image/svg+xml;base64,${btoa(svg)}`;
}

/** A drawn picture, so the demo needs no real photos of anyone. */
function picture(sky: string, ground: string, sun: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800"><rect width="800" height="800" fill="${sky}"/><circle cx="560" cy="240" r="90" fill="${sun}"/><path d="M0 560 Q200 440 420 560 T800 520 V800 H0Z" fill="${ground}"/></svg>`;
  return drawing(svg);
}

/** A drawn bill. */
function bill(title: string, lines: [string, string][]): string {
  const rows = lines.map(([what, price], index) => `<text x="40" y="${190 + index * 60}">${what}</text><text x="560" y="${190 + index * 60}" text-anchor="end">${price}</text>`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="${220 + lines.length * 60}" font-family="monospace" font-size="26"><rect width="100%" height="100%" fill="#fffdf5"/><text x="300" y="90" text-anchor="middle" font-size="36">${title}</text>${rows.join('')}</svg>`;
  return drawing(svg);
}

/** A made-up group with something on every screen. Every time is relative to now, so it never looks old. */
export function demoTables(now: Date): Tables {
  const at = (offset: number) => new Date(now.getTime() + offset).toISOString();
  /** A day from now or before, at an exact hour, as people plan things. */
  const dayAt = (days: number, hour: number) => {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, hour);
    return day.toISOString();
  };
  const voters = (...ids: string[]) => ids.map((user_id) => ({ user_id }));
  const mine = (row: Row): Row => ({ group_id: GROUP, ...row });
  const even = (total: number, people: string[]) => people.map((user_id) => ({ user_id, share_paise: total / people.length }));
  const comment = (id: string, author: string, body: string, ago: number, on: Row, parent_id: string | null = null) =>
    mine({ id, author, body, created_at: at(-ago), parent_id, deleted_at: null, plan_id: null, expense_id: null, post_id: null, photo_id: null, ...on });
  const reaction = (user_id: string, emoji: string, on: Row) => mine({ user_id, emoji, ...on });

  return {
    profiles: [
      { id: DEMO_USER, name: 'Guest', avatar_url: null, upi_id: 'guest@okdemo' },
      { id: ASHA, name: 'Asha', avatar_url: picture('#9B51E0', '#F2C94C', '#FFFFFF'), upi_id: 'asha@okdemo' },
      { id: DEV, name: 'Dev', avatar_url: null, upi_id: null },
      { id: RAVI, name: 'Ravi', avatar_url: picture('#27AE60', '#1F3A5F', '#F2994A'), upi_id: 'ravi@okdemo' },
      { id: MEERA, name: 'Meera', avatar_url: null, upi_id: null },
    ],
    groups: [{ id: GROUP, name: 'Chai & Chaos', emoji: '☕', color: '#F2994A', motto: 'Five plans, one happens', created_by: DEMO_USER }],
    memberships: EVERYONE.map((user_id, index) =>
      mine({
        user_id,
        role: user_id === DEMO_USER ? 'owner' : 'member',
        joined_at: at(-(90 - index) * DAY),
        left_at: null,
        nickname: user_id === RAVI ? 'Captain' : null,
        title: { [DEV]: 'Always 10 minutes away', [MEERA]: 'Keeper of receipts' }[user_id] ?? null,
      }),
    ),
    invites: [],
    plans: [
      mine({
        id: 'demo-plan-trek', title: 'Sunrise trek', created_by: ASHA, created_at: at(-5 * HOUR), votes_close_at: null,
        confirmed_time: null, confirmed_place: null, cancelled_at: null,
        plan_answers: voters(ASHA, RAVI, MEERA),
        plan_options: [
          { id: 'demo-trek-sat', starts_at: dayAt(4, 5), place: null, plan_votes: voters(ASHA, RAVI, MEERA) },
          { id: 'demo-trek-sun', starts_at: dayAt(5, 5), place: null, plan_votes: voters(RAVI) },
          { id: 'demo-trek-hill', starts_at: null, place: 'Nandi Hills', plan_votes: voters(ASHA, MEERA) },
          { id: 'demo-trek-fort', starts_at: null, place: 'Skandagiri', plan_votes: voters(RAVI) },
        ],
      }),
      mine({
        id: 'demo-plan-dinner', title: "Meera's birthday dinner", created_by: DEV, created_at: at(-3 * DAY), votes_close_at: null,
        confirmed_time: 'demo-dinner-time', confirmed_place: 'demo-dinner-place', cancelled_at: null,
        plan_answers: voters(...EVERYONE),
        plan_options: [
          { id: 'demo-dinner-time', starts_at: dayAt(2, 20), place: null, plan_votes: voters(DEMO_USER, DEV, ASHA, RAVI) },
          { id: 'demo-dinner-place', starts_at: null, place: 'The usual dhaba', plan_votes: voters(DEMO_USER, DEV) },
        ],
      }),
      mine({
        id: 'demo-plan-beach', title: 'Goa weekend', created_by: RAVI, created_at: at(-40 * DAY), votes_close_at: null,
        confirmed_time: 'demo-beach-time', confirmed_place: null, cancelled_at: null,
        plan_answers: voters(...EVERYONE),
        plan_options: [{ id: 'demo-beach-time', starts_at: dayAt(-30, 9), place: null, plan_votes: voters(...EVERYONE) }],
      }),
    ],
    nudges: [
      mine({ id: 'demo-nudge-1', plan_id: 'demo-plan-trek', from_user: ASHA, to_user: DEMO_USER, created_at: at(-2 * HOUR) }),
    ],
    expenses: [
      mine({ id: 'demo-exp-hotel', description: 'Goa hotel', amount_paise: 1_250_000, paid_by: RAVI, created_by: RAVI, created_at: at(-29 * DAY), deleted_at: null, receipt: bill('Sea Breeze Stay', [['2 rooms, 2 nights', '11,000'], ['Breakfast', '1,500'], ['Total', '12,500']]), expense_shares: even(1_250_000, EVERYONE) }),
      mine({ id: 'demo-exp-cab', description: 'Airport cab', amount_paise: 180_000, paid_by: DEMO_USER, created_by: DEMO_USER, created_at: at(-28 * DAY), deleted_at: null, expense_shares: even(180_000, EVERYONE) }),
      mine({ id: 'demo-exp-film', description: 'Film tickets', amount_paise: 140_000, paid_by: ASHA, created_by: ASHA, created_at: at(-2 * DAY), deleted_at: null, expense_shares: even(140_000, [DEMO_USER, ASHA, DEV, MEERA]) }),
      mine({ id: 'demo-exp-chai', description: 'Chai and samosas', amount_paise: 42_000, paid_by: DEMO_USER, created_by: DEMO_USER, created_at: at(-20 * HOUR), deleted_at: null, expense_shares: even(42_000, [DEMO_USER, DEV, MEERA]) }),
      mine({ id: 'demo-exp-twice', description: 'Film tickets again', amount_paise: 140_000, paid_by: ASHA, created_by: DEV, created_at: at(-47 * HOUR), deleted_at: at(-46 * HOUR), deleted_by: DEV, expense_shares: even(140_000, [DEMO_USER, ASHA, DEV, MEERA]) }),
    ],
    settlements: [
      mine({ id: 'demo-pay-1', paid_by: ASHA, paid_to: RAVI, amount_paise: 250_000, method: 'upi', created_by: ASHA, created_at: at(-20 * DAY), deleted_by: null }),
      mine({ id: 'demo-pay-2', paid_by: MEERA, paid_to: RAVI, amount_paise: 250_000, method: 'cash', created_by: RAVI, created_at: at(-6 * DAY), deleted_by: null }),
    ],
    statuses: [
      mine({ id: 'demo-status-dev', user_id: DEV, emoji: '☕', words: 'Up for chai', joinable: true, ends_at: at(2 * HOUR), status_joins: voters(MEERA) }),
      mine({ id: 'demo-status-asha', user_id: ASHA, emoji: '📚', words: 'Exams till Friday', joinable: false, ends_at: at(9 * HOUR), status_joins: [] }),
    ],
    polls: [
      mine({
        id: 'demo-poll-food', question: 'What are we eating tonight?', created_by: MEERA, created_at: at(-HOUR), closes_at: at(8 * HOUR),
        poll_options: [
          { id: 'demo-poll-pizza', label: 'Pizza', position: 1, poll_votes: voters(DEV) },
          { id: 'demo-poll-dosa', label: 'Dosa', position: 2, poll_votes: voters(MEERA, RAVI) },
          { id: 'demo-poll-momos', label: 'Momos', position: 3, poll_votes: [] },
        ],
      }),
    ],
    spaces: [
      mine({ id: 'demo-space-trips', name: 'Trips', emoji: '🌴', created_by: RAVI, created_at: at(-60 * DAY) }),
      mine({ id: 'demo-space-films', name: 'Films', emoji: '🎬', created_by: ASHA, created_at: at(-50 * DAY) }),
    ],
    posts: [
      mine({ id: 'demo-post-hampi', space_id: 'demo-space-trips', author: RAVI, body: 'Hampi next? Seven hours by road, and the boulders alone are worth it.', created_at: at(-26 * HOUR) }),
      mine({ id: 'demo-post-packing', space_id: 'demo-space-trips', author: MEERA, body: 'Packing list from last time: torch, power bank, and somebody please bring the cards.', created_at: at(-12 * DAY) }),
      mine({ id: 'demo-post-film', space_id: 'demo-space-films', author: ASHA, body: 'Everyone who slept through the second half has to rewatch it.', created_at: at(-2 * DAY) }),
    ],
    photos: [
      mine({ id: 'demo-photo-hill', author: DEV, path: picture('#F2C94C', '#6B4E71', '#EB5757'), caption: 'Made it up before you lot woke up', created_at: at(-4 * HOUR), expires_at: at(20 * HOUR), plan_id: null }),
      mine({ id: 'demo-photo-roof', author: MEERA, path: picture('#1F3A5F', '#0B1B2B', '#F2F2F2'), caption: null, created_at: at(-15 * HOUR), expires_at: at(9 * HOUR), plan_id: null }),
      mine({ id: 'demo-photo-goa', author: RAVI, path: picture('#56CCF2', '#E8C48A', '#FFE08A'), caption: 'Day one', created_at: at(-30 * DAY), expires_at: 'infinity', plan_id: 'demo-plan-beach' }),
      mine({ id: 'demo-photo-sunset', author: ASHA, path: picture('#F2994A', '#2D9CDB', '#F2C94C'), caption: 'Nobody wanted to leave', created_at: at(-29 * DAY), expires_at: 'infinity', plan_id: 'demo-plan-beach' }),
    ],
    comments: [
      comment('demo-com-1', RAVI, 'Can we leave at 4 instead?', 3 * HOUR, { plan_id: 'demo-plan-trek' }),
      comment('demo-com-2', ASHA, 'Only if you drive', 2.5 * HOUR, { plan_id: 'demo-plan-trek' }, 'demo-com-1'),
      comment('demo-com-3', DEV, 'I vote for the bus', 20 * HOUR, { post_id: 'demo-post-hampi' }),
      comment('demo-com-4', MEERA, 'Show-off', 3.5 * HOUR, { photo_id: 'demo-photo-hill' }),
    ],
    reactions: [
      reaction(ASHA, '🔥', { photo_id: 'demo-photo-hill' }),
      reaction(MEERA, '😂', { photo_id: 'demo-photo-hill' }),
      reaction(DEV, '❤️', { post_id: 'demo-post-hampi' }),
      reaction(ASHA, '❤️', { post_id: 'demo-post-hampi' }),
      reaction(MEERA, '😂', { comment_id: 'demo-com-2' }),
    ],
  };
}
