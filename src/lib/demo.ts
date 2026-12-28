/**
 * A stand-in for the database, for people trying Huddle without an account. It keeps made-up rows in
 * memory and answers the same calls as Supabase, so every screen runs its real code. Nothing is sent
 * anywhere, and closing the page forgets it all. See docs/adr/0015-demo-in-memory.md.
 */
import { DEMO_USER, demoTables } from '@/lib/demo-data';

// Rows here have the database's shape, which the app never describes in types.
export type Row = Record<string, any>;
export type Tables = Record<string, Row[]>;
type Result = { data: unknown; error: { message: string } | null };

const HOUR = 60 * 60 * 1000;
/** Tables whose rows can have reactions, and what one row is called. */
const KINDS: Record<string, string> = { posts: 'post', comments: 'comment', statuses: 'status', photos: 'photo' };
const REACTABLE = Object.values(KINDS);
const COMMENTABLE = ['plan', 'expense', 'post', 'photo'];

/** Adds what a real query would fetch along with each row. Extra fields do no harm, so it always adds everything. */
function withRelated(tables: Tables, table: string, row: Row): Row {
  const find = (name: string, id: string | null) => tables[name].find((other) => other.id === id) ?? null;
  const kind = KINDS[table];
  const related: Row = {};
  if (kind) related.reactions = tables.reactions.filter((reaction) => reaction[`${kind}_id`] === row.id);
  if (table === 'posts' || table === 'photos') {
    related.comments = [{ count: tables.comments.filter((comment) => comment[`${kind}_id`] === row.id && !comment.deleted_at).length }];
  }
  if (table === 'posts') related.spaces = find('spaces', row.space_id);
  if (table === 'spaces') related.posts = tables.posts.filter((post) => post.space_id === row.id).sort(newestFirst);
  if (table === 'memberships') related.groups = find('groups', row.group_id);
  if (table === 'comments') {
    related.plans = find('plans', row.plan_id);
    related.expenses = find('expenses', row.expense_id);
    related.posts = find('posts', row.post_id);
  }
  return { ...row, ...related };
}

const newestFirst = (a: Row, b: Row) => (a.created_at < b.created_at ? 1 : -1);

/** The group_balances view: what each person paid, less their shares, with payments counted in. */
function balances(tables: Tables): Row[] {
  const net = new Map<string, number>();
  const add = (userId: string, paise: number) => net.set(userId, (net.get(userId) ?? 0) + paise);
  for (const expense of tables.expenses.filter((row) => !row.deleted_at)) {
    add(expense.paid_by, expense.amount_paise);
    for (const share of expense.expense_shares) add(share.user_id, -share.share_paise);
  }
  for (const payment of tables.settlements.filter((row) => !row.deleted_by)) {
    add(payment.paid_by, payment.amount_paise);
    add(payment.paid_to, -payment.amount_paise);
  }
  return [...net].map(([user_id, net_paise]) => ({ group_id: tables.groups[0].id, user_id, net_paise }));
}

/** The parts of a Supabase query the app uses. Runs when awaited, like the real one. */
class Query implements PromiseLike<Result> {
  private tests: ((row: Row) => boolean)[] = [];
  private patch: Row | null = null;
  private sortBy: { column: string; ascending: boolean } | null = null;
  private max = Infinity;
  private one = false;

  constructor(
    private tables: Tables,
    private table: string,
  ) {}

  /** Columns are ignored: rows come back whole. */
  select() {
    return this;
  }
  update(patch: Row) {
    this.patch = patch;
    return this;
  }
  eq(column: string, value: unknown) {
    // "comments.deleted_at" filters a nested list, which withRelated has already done.
    if (!column.includes('.')) this.tests.push((row) => (row[column] ?? null) === value);
    return this;
  }
  is(column: string, value: null) {
    return this.eq(column, value);
  }
  not(column: string, _operator: 'is', _value: null) {
    this.tests.push((row) => (row[column] ?? null) !== null);
    return this;
  }
  in(column: string, values: unknown[]) {
    this.tests.push((row) => values.includes(row[column]));
    return this;
  }
  /** Times are ISO text, which sorts in time order, and "infinity" sorts after them all. */
  gt(column: string, value: string) {
    this.tests.push((row) => row[column] > value);
    return this;
  }
  order(column: string, options?: { ascending?: boolean; referencedTable?: string }) {
    if (!options?.referencedTable) this.sortBy = { column, ascending: options?.ascending ?? true };
    return this;
  }
  limit(count: number, options?: { referencedTable?: string }) {
    if (!options?.referencedTable) this.max = count;
    return this;
  }
  single() {
    this.one = true;
    return this;
  }
  maybeSingle() {
    return this.single();
  }

  then<A, B>(done: (result: Result) => A | PromiseLike<A>, failed?: (reason: unknown) => B | PromiseLike<B>) {
    return Promise.resolve(this.run()).then(done, failed);
  }

  private run(): Result {
    const now = new Date().toISOString();
    const source = this.table === 'group_balances' ? balances(this.tables) : this.tables[this.table];
    let rows = source.filter(
      (row) => !(row.expires_at <= now) && !(row.ends_at <= now) && this.tests.every((test) => test(row)),
    );
    if (this.patch) for (const row of rows) Object.assign(row, this.patch);
    if (this.sortBy) {
      const { column, ascending } = this.sortBy;
      rows = [...rows].sort((a, b) => (a[column] === b[column] ? 0 : a[column] > b[column] === ascending ? 1 : -1));
    }
    const found = rows.slice(0, this.max).map((row) => withRelated(this.tables, this.table, row));
    return { data: this.one ? (found[0] ?? null) : found, error: null };
  }
}

/** What each database function does here. The screens already stop most mistakes, so few rules are repeated. */
function actions(tables: Tables, newId: () => string): Record<string, (args: Row) => unknown> {
  const me = DEMO_USER;
  const now = () => new Date().toISOString();
  const later = (hours: number) => new Date(Date.now() + hours * HOUR).toISOString();
  const get = (table: string, id: string) => {
    const row = tables[table].find((candidate) => candidate.id === id);
    if (!row) throw new Error('That is no longer here.');
    return row;
  };
  const add = (table: string, row: Row): string => {
    const id = newId();
    tables[table].push({ id, group_id: tables.groups[0].id, created_at: now(), ...row });
    return id;
  };
  const drop = (table: string, gone: (row: Row) => boolean) => {
    tables[table] = tables[table].filter((row) => !gone(row));
  };
  const withoutMe = (list: Row[]) => list.filter((row) => row.user_id !== me);
  const withMe = (list: Row[], joined: boolean) => (joined ? [...withoutMe(list), { user_id: me }] : withoutMe(list));
  /** Turns { on_post: "7" } into { post_id: "7" }. */
  const target = (args: Row, kinds: string[]) => Object.fromEntries(kinds.map((kind) => [`${kind}_id`, args[`on_${kind}`] ?? null]));

  return {
    create_expense: ({ what, total_paise, payer, shares }) =>
      add('expenses', { description: what, amount_paise: total_paise, paid_by: payer, created_by: me, deleted_at: null, expense_shares: shares }),
    delete_expense: ({ eid }) => void Object.assign(get('expenses', eid), { deleted_at: now(), deleted_by: me }),
    set_receipt: ({ eid, file }) => void (get('expenses', eid).receipt = file),
    create_settlement: ({ payer, payee, total_paise, how }) =>
      add('settlements', { paid_by: payer, paid_to: payee, amount_paise: total_paise, method: how, created_by: me, deleted_by: null }),
    undo_settlement: ({ sid }) => void Object.assign(get('settlements', sid), { deleted_at: now(), deleted_by: me }),

    create_plan: ({ what, times, places, closes_at }) =>
      add('plans', {
        title: what, created_by: me, votes_close_at: closes_at, confirmed_time: null, confirmed_place: null, cancelled_at: null,
        plan_answers: [{ user_id: me }],
        plan_options: [
          ...times.map((starts_at: string) => ({ id: newId(), starts_at, place: null, plan_votes: [{ user_id: me }] })),
          ...places.map((place: string) => ({ id: newId(), starts_at: null, place, plan_votes: [{ user_id: me }] })),
        ],
      }),
    answer_plan: ({ pid, option_ids }) => {
      const plan = get('plans', pid);
      plan.plan_answers = withMe(plan.plan_answers, true);
      for (const option of plan.plan_options) option.plan_votes = withMe(option.plan_votes, option_ids.includes(option.id));
    },
    confirm_plan: ({ pid, time_option, place_option }) =>
      void Object.assign(get('plans', pid), { confirmed_time: time_option, confirmed_place: place_option }),
    cancel_plan: ({ pid }) => void (get('plans', pid).cancelled_at = now()),
    nudge_about_plan: ({ pid, who }) => add('nudges', { plan_id: pid, from_user: me, to_user: who }),
    nudge_to_pay: ({ who }) => add('nudges', { plan_id: null, from_user: me, to_user: who }),

    add_comment: ({ words, reply_to, ...args }) =>
      add('comments', { author: me, body: words, parent_id: reply_to, deleted_at: null, ...target(args, COMMENTABLE) }),
    delete_comment: ({ cid }) => void Object.assign(get('comments', cid), { body: null, deleted_at: now() }),
    react: ({ icon, ...args }) => {
      const on = target(args, REACTABLE);
      drop('reactions', (row) => row.user_id === me && REACTABLE.every((kind) => (row[`${kind}_id`] ?? null) === on[`${kind}_id`]));
      if (icon) add('reactions', { user_id: me, emoji: icon, ...on });
    },

    set_status: ({ icon, what, can_join, hours }) => {
      drop('statuses', (row) => row.user_id === me);
      add('statuses', { user_id: me, emoji: icon, words: what || null, joinable: can_join, ends_at: later(hours), status_joins: [] });
    },
    clear_status: () => drop('statuses', (row) => row.user_id === me),
    join_status: ({ sid, joining }) => {
      const status = get('statuses', sid);
      status.status_joins = withMe(status.status_joins, joining);
    },

    create_poll: ({ what, choices, days }) =>
      add('polls', {
        question: what, created_by: me, closes_at: later(days * 24),
        poll_options: choices.map((label: string, position: number) => ({ id: newId(), label, position, poll_votes: [] })),
      }),
    vote_poll: ({ pid, choice }) => {
      for (const option of get('polls', pid).poll_options) option.poll_votes = withMe(option.poll_votes, option.id === choice);
    },
    delete_poll: ({ pid }) => drop('polls', (row) => row.id === pid),

    create_space: ({ what, icon }) => {
      if (tables.spaces.some((space) => space.name.toLowerCase() === what.toLowerCase())) throw new Error('there is already a space with that name');
      return add('spaces', { name: what, emoji: icon, created_by: me });
    },
    delete_space: ({ sid }) => {
      drop('spaces', (row) => row.id === sid);
      drop('posts', (row) => row.space_id === sid);
    },
    add_post: ({ sid, words }) => add('posts', { space_id: sid, author: me, body: words }),
    delete_post: ({ pid }) => {
      drop('posts', (row) => row.id === pid);
      drop('comments', (row) => row.post_id === pid);
    },

    add_photo: ({ file, words, on_plan }) =>
      add('photos', { author: me, path: file, caption: words.trim() || null, plan_id: on_plan, expires_at: on_plan ? 'infinity' : later(24) }),
    keep_photo: ({ pid }) => void (get('photos', pid).expires_at = 'infinity'),
    delete_photo: ({ pid }) => {
      drop('photos', (row) => row.id === pid);
      drop('comments', (row) => row.photo_id === pid);
    },

    name_member: ({ who, nick, fun_title }) => {
      const member = tables.memberships.find((row) => row.user_id === who)!;
      Object.assign(member, { nickname: nick.trim() || null, title: fun_title.trim() || null });
    },
  };
}

/** The same shape as the Supabase client, for as much of it as the app uses while signed in. */
export function createDemoClient(now = new Date()) {
  const tables = demoTables(now);
  const uploads = new Map<string, string>();
  let count = 0;
  const run = actions(tables, () => `demo-new-${++count}`);

  function call(name: string, args: Row): Result {
    if (!run[name]) return { data: null, error: { message: "The demo can't do this. Sign in to use it with your friends." } };
    try {
      return { data: run[name](args) ?? null, error: null };
    } catch (error) {
      return { data: null, error: { message: (error as Error).message } };
    }
  }

  return {
    from: (table: string) => new Query(tables, table),
    rpc: (name: string, args: Row = {}) => {
      const answer = Promise.resolve(call(name, args));
      return Object.assign(answer, { single: () => answer });
    },
    storage: {
      from: () => ({
        // Sample photos have the picture itself as their path. Uploaded ones are looked up.
        createSignedUrls: async (paths: string[]) => ({
          data: paths.map((path) => ({ path, signedUrl: uploads.get(path) ?? path })),
          error: null,
        }),
        upload: async (path: string, file: ArrayBuffer) => {
          let text = '';
          for (const byte of new Uint8Array(file)) text += String.fromCharCode(byte);
          uploads.set(path, `data:image/jpeg;base64,${btoa(text)}`);
          return { data: { path }, error: null };
        },
      }),
    },
  };
}
