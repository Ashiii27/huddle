import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { billsFor } from '../bills';
import { addComment, loadComments, loadRecentComments } from '../comments';
import { createDemoClient } from '../demo';
import { DEMO_USER } from '../demo-data';
import { createExpense, equalShares, loadExpense, loadGroupMoney } from '../expenses';
import { simplifyDebts } from '../money';
import { loadNudges } from '../nudges';
import { loadPeople, saveGroupLook } from '../people';
import { deletePhoto, loadKeptPhotos, loadPhoto, loadPhotos, loadPlanPhotos } from '../photos';
import { answerPlan, loadGroupPlans } from '../plans';
import { loadGroupPolls, myChoice, votePoll } from '../polls';
import { react } from '../reactions';
import { removeReceipt } from '../receipts';
import { createSettlement, undoSettlement } from '../settlements';
import { createSpace, loadRecentPosts, loadSpace, loadSpaces } from '../spaces';
import { joinStatus, loadGroupStatuses } from '../statuses';

// The app's own loaders, running against the demo instead of Supabase.
let mockClient: ReturnType<typeof createDemoClient>;
jest.mock('@/lib/supabase', () => ({
  supabase: { from: (table: string) => mockClient.from(table), rpc: (name: string, args: object) => mockClient.rpc(name, args), get storage() { return mockClient.storage; } },
}));

const GROUP = 'demo-group';

describe('the demo', () => {
  beforeEach(() => {
    mockClient = createDemoClient();
  });

  it('has something on every screen', async () => {
    const { people, plans } = await loadGroupPlans(GROUP);
    expect(people).toHaveLength(5);
    expect(people.find((person) => person.realName === 'Ravi')?.name).toBe('Captain');
    expect(plans.map((plan) => plan.title)).toContain('Sunrise trek');
    expect((await loadGroupPolls(GROUP)).polls).toHaveLength(1);
    expect((await loadGroupStatuses(GROUP)).statuses).toHaveLength(2);
    expect((await loadSpaces(GROUP)).spaces[0].latest?.body).toMatch(/^Hampi/);
    expect((await loadSpace(GROUP, 'demo-space-trips')).posts.map((post) => post.comments)).toEqual([1, 0]);
    expect((await loadPhotos(GROUP)).photos).toHaveLength(2);
    expect((await loadKeptPhotos(GROUP, 24)).photos).toHaveLength(2);
    expect(await loadPlanPhotos('demo-plan-beach')).toHaveLength(2);
    expect((await loadPhoto(GROUP, 'demo-photo-hill')).photo?.source?.uri).toMatch(/^data:image/);
    expect(await loadRecentPosts(GROUP)).toHaveLength(3);
    expect((await loadRecentComments(GROUP)).map((comment) => comment.about)).toContain('Sunrise trek');
    expect(await loadNudges(GROUP)).toHaveLength(1);
  });

  it('keeps the money adding up to zero, before and after a new expense', async () => {
    const total = async () => (await loadGroupMoney(GROUP)).balances.reduce((sum, balance) => sum + balance.netPaise, 0);
    expect(await total()).toBe(0);
    const everyone = (await loadPeople(GROUP)).map((person) => person.userId);
    await createExpense({ groupId: GROUP, description: 'Auto', amountPaise: 10_001, paidBy: DEMO_USER, shares: equalShares(10_001, everyone) });
    expect((await loadGroupMoney(GROUP)).expenses[0].description).toBe('Auto');
    expect(await total()).toBe(0);
  });

  it('stamps a bill you pay, and asks for it again when you undo it', async () => {
    const before = await loadGroupMoney(GROUP);
    const [payment] = billsFor(simplifyDebts(before.balances), before.settlements, DEMO_USER, null).mine;
    expect(payment).toEqual({ from: DEMO_USER, to: 'demo-ravi', amountPaise: 113_000 });
    const justPaid = { payment, method: 'upi' as const, known: before.settlements.map((settlement) => settlement.id) };
    const bills = async () => {
      const { balances, settlements } = await loadGroupMoney(GROUP);
      return billsFor(simplifyDebts(balances), settlements, DEMO_USER, justPaid);
    };

    await createSettlement({ groupId: GROUP, paidBy: payment.from, paidTo: payment.to, amountPaise: payment.amountPaise, method: 'upi' });
    const paid = await bills();
    expect(paid.mine).toEqual([]);
    expect(paid.settled?.id).toBeTruthy();

    await undoSettlement(paid.settled!.id!);
    expect(await bills()).toMatchObject({ mine: [payment], settled: null });
  });

  it('remembers what you do until you leave', async () => {
    await votePoll('demo-poll-food', 'demo-poll-pizza');
    await votePoll('demo-poll-food', 'demo-poll-dosa');
    expect(myChoice((await loadGroupPolls(GROUP)).polls[0], DEMO_USER)).toBe('demo-poll-dosa');

    await answerPlan('demo-plan-trek', ['demo-trek-sat']);
    const trek = (await loadGroupPlans(GROUP)).plans.find((plan) => plan.id === 'demo-plan-trek');
    expect(trek?.times.map((time) => time.voters.includes(DEMO_USER))).toEqual([true, false]);

    await joinStatus('demo-status-dev', true);
    expect((await loadGroupStatuses(GROUP)).statuses.find((status) => status.joinable)?.joined).toContain(DEMO_USER);

    await addComment({ kind: 'photo', id: 'demo-photo-hill' }, 'Wow', null);
    await react({ kind: 'photo', id: 'demo-photo-hill' }, '👍');
    await react({ kind: 'photo', id: 'demo-photo-hill' }, '❤️');
    expect((await loadComments({ kind: 'photo', id: 'demo-photo-hill' })).map((comment) => comment.body)).toContain('Wow');
    const { photo } = await loadPhoto(GROUP, 'demo-photo-hill');
    expect(photo?.reactions.filter((reaction) => reaction.userId === DEMO_USER)).toEqual([{ emoji: '❤️', userId: DEMO_USER }]);

    await deletePhoto('demo-photo-hill');
    expect((await loadPhoto(GROUP, 'demo-photo-hill')).photo).toBeNull();
    await saveGroupLook(GROUP, { name: 'New name', emoji: '🎉', color: '#27AE60', motto: null });

    mockClient = createDemoClient();
    expect((await loadPhoto(GROUP, 'demo-photo-hill')).photo).not.toBeNull();
  });

  it('shows a receipt, and removes it', async () => {
    expect((await loadExpense(GROUP, 'demo-exp-hotel')).receipt?.uri).toMatch(/^data:image/);
    await removeReceipt('demo-exp-hotel');
    expect(await loadExpense(GROUP, 'demo-exp-hotel')).toMatchObject({ receipt: null, expense: { description: 'Goa hotel' } });
  });

  it('explains what it refuses', async () => {
    await expect(createSpace(GROUP, 'trips', '🌴')).rejects.toMatchObject({ message: 'there is already a space with that name' });
    const { error } = await mockClient.rpc('create_invite', {});
    expect(error?.message).toMatch(/Sign in/);
  });
});
