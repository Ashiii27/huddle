/**
 * Money helpers. Amounts are always integer paise (1 INR = 100 paise), never floats,
 * matching the `amount_paise bigint` columns in the database.
 */

export type Balance = { userId: string; netPaise: number };
export type Payment = { from: string; to: string; amountPaise: number };

/** Format paise as an INR string, for example 124050 -> "₹1,240.50". */
export function formatInr(paise: number): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(rupees);
}

/** The most one expense can be: 1 crore rupees, the same cap the database enforces. */
export const MAX_EXPENSE_PAISE = 1_000_000_000;

/**
 * Read a typed rupee amount as paise, for example "1,240.5" -> 124050. Works on the digits
 * themselves, so there is no float rounding. Returns null for anything that isn't an amount.
 */
export function parseRupees(input: string): number | null {
  const match = /^(\d{1,10})?(?:\.(\d{0,2}))?$/.exec(input.replace(/[₹,\s]/g, ''));
  if (!match || (!match[1] && !match[2])) return null;
  return Number(match[1] ?? '0') * 100 + Number((match[2] ?? '').padEnd(2, '0'));
}

/**
 * Split an amount equally. The remainder paise go to the first participants,
 * so the shares always sum exactly to the total.
 */
export function splitEqually(totalPaise: number, userIds: string[]): Map<string, number> {
  if (!Number.isInteger(totalPaise) || totalPaise < 0) throw new Error('totalPaise must be a non-negative integer');
  if (userIds.length === 0) throw new Error('at least one participant is required');
  const base = Math.floor(totalPaise / userIds.length);
  let remainder = totalPaise - base * userIds.length;
  const shares = new Map<string, number>();
  for (const id of userIds) {
    shares.set(id, base + (remainder > 0 ? 1 : 0));
    if (remainder > 0) remainder -= 1;
  }
  return shares;
}

/**
 * Debt simplification (minimum cash flow, greedy): repeatedly settle the
 * largest debtor against the largest creditor. Produces at most n-1 payments.
 * Positive netPaise means the user is owed money; negative means they owe.
 * Ties are broken by user id, so everyone in the group is shown the same payments.
 */
export function simplifyDebts(balances: Balance[]): Payment[] {
  const total = balances.reduce((sum, b) => sum + b.netPaise, 0);
  if (total !== 0) throw new Error(`balances must sum to zero, got ${total}`);

  const creditors = balances.filter((b) => b.netPaise > 0).map((b) => ({ ...b }));
  const debtors = balances.filter((b) => b.netPaise < 0).map((b) => ({ ...b }));
  const payments: Payment[] = [];

  while (creditors.length > 0 && debtors.length > 0) {
    creditors.sort((a, b) => b.netPaise - a.netPaise || byUserId(a, b));
    debtors.sort((a, b) => a.netPaise - b.netPaise || byUserId(a, b));
    const creditor = creditors[0];
    const debtor = debtors[0];
    const amount = Math.min(creditor.netPaise, -debtor.netPaise);

    payments.push({ from: debtor.userId, to: creditor.userId, amountPaise: amount });
    creditor.netPaise -= amount;
    debtor.netPaise += amount;
    if (creditor.netPaise === 0) creditors.shift();
    if (debtor.netPaise === 0) debtors.shift();
  }
  return payments;
}

function byUserId(a: Balance, b: Balance): number {
  return a.userId < b.userId ? -1 : 1;
}

/** Whether this looks like a UPI ID, such as asha@okhdfc. Same rule as `profiles.upi_id`. */
export function isUpiId(value: string): boolean {
  return /^[\w.\-]{2,255}@[a-zA-Z][a-zA-Z0-9.\-]{1,64}$/.test(value);
}

/**
 * Build a UPI deep link that opens GPay, PhonePe or Paytm with the amount filled in.
 * See the NPCI UPI linking spec: upi://pay?pa=<vpa>&pn=<name>&am=<amount>&cu=INR&tn=<note>
 * Spaces are sent as %20, not the + that URLSearchParams writes, which some apps show as is.
 */
export function buildUpiLink(params: { vpa: string; name: string; amountPaise: number; note?: string }): string {
  if (!isUpiId(params.vpa)) throw new Error('invalid UPI id');
  if (!Number.isInteger(params.amountPaise) || params.amountPaise <= 0) throw new Error('amount must be positive paise');
  const query = [
    `pa=${params.vpa}`,
    `pn=${encodeURIComponent(params.name)}`,
    `am=${(params.amountPaise / 100).toFixed(2)}`,
    'cu=INR',
  ];
  if (params.note) query.push(`tn=${encodeURIComponent(params.note)}`);
  return `upi://pay?${query.join('&')}`;
}
