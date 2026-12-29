/** Which bills you see in Money, and what happens to one you've just settled. No network, so it's easy to test. */
import type { Payment } from '@/lib/money';
import type { PaymentMethod, Settlement } from '@/lib/settlements';

/** A payment you recorded a moment ago. `known` is every payment there was before it, so the new one can be told apart. */
export type JustPaid = { payment: Payment; method: PaymentMethod; known: string[] };

export type Bills = {
  /** Payments to or from you. */
  mine: Payment[];
  /** Payments between other people. */
  others: Payment[];
  /** The bill to stamp. `id` is the saved payment, or null until it has been loaded. */
  settled: { payment: Payment; method: PaymentMethod; id: string | null } | null;
};

/** The same two people always have the same bill, whatever the amount. */
export const billKey = (payment: Payment) => `${payment.from}-${payment.to}`;

/** Sorts out the bills. One you've just settled stays, so you can see it's done and undo it. */
export function billsFor(payments: Payment[], settlements: Settlement[], me: string, justPaid: JustPaid | null): Bills {
  const isMine = (payment: Payment) => payment.from === me || payment.to === me;
  const mine = payments.filter(isMine);
  const others = payments.filter((payment) => !isMine(payment));
  if (!justPaid) return { mine, others, settled: null };

  const { payment, method, known } = justPaid;
  const isSameBill = (other: Payment) => billKey(other) === billKey(payment);
  const saved = settlements.find(
    (settlement) =>
      !known.includes(settlement.id) &&
      settlement.paidBy === payment.from &&
      settlement.paidTo === payment.to &&
      settlement.amountPaise === payment.amountPaise,
  );
  // Not loaded yet, so the balances are from before the payment and still ask for it.
  if (!saved) return { mine: mine.filter((other) => !isSameBill(other)), others, settled: { payment, method, id: null } };
  // Undone, or there's something new to pay. Then what's owed matters more than what was.
  if (saved.undoneBy || mine.some(isSameBill)) return { mine, others, settled: null };
  return { mine, others, settled: { payment, method, id: saved.id } };
}
