import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button, ErrorText } from '@/components/form';
import { Icon } from '@/components/icon';
import { DayMark, Ledger } from '@/components/ledger';
import { NudgeButton } from '@/components/nudge-button';
import { Pile, type Slip } from '@/components/pile';
import { Section, Tear } from '@/components/screen';
import { Stamp } from '@/components/stamp';
import { ThemedText } from '@/components/themed-text';
import { MinTap, Spacing } from '@/constants/theme';
import { useAction } from '@/hooks/use-action';
import { billKey, type Bills, type JustPaid } from '@/lib/bills';
import type { GroupMoney } from '@/lib/expenses';
import { successHaptic } from '@/lib/haptics';
import { buildUpiLink, formatInr, isUpiId, type Payment } from '@/lib/money';
import { nudgedToPay, nudgeToPay, type Nudge } from '@/lib/nudges';
import type { Person } from '@/lib/people';
import { useSession } from '@/lib/session';
import { createSettlement, undoSettlement, type PaymentMethod, type Settlement } from '@/lib/settlements';

type Shared = { me: string; nameOf: (userId: string) => string; onChanged: () => void };

/** How many payments between other people to show at first. */
const OTHERS_SHOWN = 4;
const PAYMENTS_SHOWN = 5;

type MyBillsProps = Shared & {
  bills: Bills;
  money: GroupMoney;
  nudges: Nudge[];
  onNudged: () => void;
  onPaid: (paid: JustPaid) => void;
};

/** What you pay, or what you're paid, one bill for each friend. The fewest that clear every balance. */
export function MyBills({ bills, money, nudges, me, nameOf, onChanged, onNudged, onPaid }: MyBillsProps) {
  const person = (userId: string) => money.people.find((other) => other.userId === userId);

  function slipFor(payment: Payment): Slip {
    const paying = payment.from === me;
    const other = paying ? payment.to : payment.from;
    const title = paying ? `You pay ${nameOf(other)}` : `${nameOf(other)} pays you`;
    return {
      key: billKey(payment),
      paper: 'pink',
      from: money.people.filter(({ userId }) => userId === other),
      why: title,
      title,
      amount: formatInr(payment.amountPaise),
      front: (
        <Bill
          payment={payment}
          other={person(other)}
          paying={paying}
          known={money.settlements.map((settlement) => settlement.id)}
          nudged={nudgedToPay(nudges, me, payment.from, new Date())}
          onNudged={onNudged}
          onChanged={onChanged}
          onPaid={onPaid}
        />
      ),
    };
  }

  function stampedSlip({ payment, method, id }: NonNullable<Bills['settled']>): Slip {
    const paid = payment.from === me;
    const other = paid ? payment.to : payment.from;
    const title = paid ? `You paid ${nameOf(other)}` : `${nameOf(other)} paid you`;
    return {
      // The same key as before it was paid, so it's the same piece of paper that gets stamped.
      key: billKey(payment),
      paper: 'pink',
      from: money.people.filter(({ userId }) => userId === other),
      why: title,
      title,
      amount: formatInr(payment.amountPaise),
      front: <SettledBill payment={payment} words={`${title} ${method === 'upi' ? 'by UPI' : 'in cash'}.`} id={id} onChanged={onChanged} />,
    };
  }

  const slips = [...(bills.settled ? [stampedSlip(bills.settled)] : []), ...bills.mine.map(slipFor)];
  return <Pile slips={slips} done={null} onOpen={router.push} />;
}

function Amount({ paise }: { paise: number }) {
  return (
    <ThemedText type="amount" adjustsFontSizeToFit numberOfLines={1}>
      {formatInr(paise)}
    </ThemedText>
  );
}

type BillProps = {
  payment: Payment;
  other: Person | undefined;
  paying: boolean;
  /** Payments there already are. */
  known: string[];
  nudged: boolean;
  onNudged: () => void;
  onChanged: () => void;
  onPaid: (paid: JustPaid) => void;
};

/**
 * One payment to or from you. UPI apps don't report back whether a payment went through, so
 * paying and recording it are separate steps, with a line between them.
 */
function Bill({ payment, other, paying, known, nudged, onNudged, onChanged, onPaid }: BillProps) {
  const { group } = useSession();
  const [busy, setBusy] = useState<PaymentMethod | null>(null);
  const [error, setError] = useState<string | null>(null);

  const name = other?.name ?? 'Someone';
  const upiId = other?.upiId;
  const canPay = paying && !!upiId && isUpiId(upiId);

  async function openUpiApp() {
    if (!other || !upiId) return;
    setError(null);
    const link = buildUpiLink({ vpa: upiId, name: other.realName, amountPaise: payment.amountPaise, note: 'Huddle' });
    try {
      // On the web, navigating keeps this page open and lets a phone hand the link to a UPI app.
      if (Platform.OS === 'web') window.location.href = link;
      else await Linking.openURL(link);
    } catch {
      setError('No UPI app opened. You can pay to the UPI ID above instead.');
    }
  }

  async function record(method: PaymentMethod) {
    if (!group) return;
    setBusy(method);
    setError(null);
    try {
      await createSettlement({
        groupId: group.id,
        paidBy: payment.from,
        paidTo: payment.to,
        amountPaise: payment.amountPaise,
        method,
      });
      successHaptic();
      onPaid({ payment, method, known });
      onChanged();
    } catch (recordError) {
      setError((recordError as { message?: string }).message ?? 'Could not record the payment.');
    }
    setBusy(null);
  }

  return (
    <>
      <View>
        <Amount paise={payment.amountPaise} />
        {canPay ? (
          <ThemedText type="small" selectable>
            To {upiId} ({other?.realName})
          </ThemedText>
        ) : null}
      </View>
      {paying ? null : (
        <View style={styles.row}>
          <ThemedText type="small" style={styles.grow}>
            Still waiting for it?
          </ThemedText>
          {group ? <NudgeButton name={name} nudged={nudged} onNudge={() => nudgeToPay(group.id, payment.from)} onDone={onNudged} /> : null}
        </View>
      )}
      <Tear />
      {canPay ? <Button title="Pay with a UPI app" icon="open_in_new" onPress={openUpiApp} /> : null}
      {paying && !canPay ? (
        <ThemedText type="small">{name} hasn&apos;t added a UPI ID yet. They can add one in the Hangout tab, under settings.</ThemedText>
      ) : null}
      <ThemedText type="small">{paying ? "Once you've paid, record it here:" : 'Got the money? Record it here:'}</ThemedText>
      <View style={styles.pair}>
        <View style={styles.half}>
          <Button
            title={paying ? 'I paid by UPI' : 'Received by UPI'}
            variant="secondary"
            compact
            onPress={() => record('upi')}
            busy={busy === 'upi'}
            disabled={busy !== null}
          />
        </View>
        <View style={styles.half}>
          <Button
            title={paying ? 'I paid in cash' : 'Received in cash'}
            variant="secondary"
            compact
            onPress={() => record('cash')}
            busy={busy === 'cash'}
            disabled={busy !== null}
          />
        </View>
      </View>
      <ErrorText>{error}</ErrorText>
    </>
  );
}

type SettledBillProps = { payment: Payment; words: string; id: string | null; onChanged: () => void };

/** A bill that has just been paid: the same paper with a stamp on it, and a way back if it was a mistake. */
function SettledBill({ payment, words, id, onChanged }: SettledBillProps) {
  return (
    <>
      <View style={styles.stamped}>
        <Amount paise={payment.amountPaise} />
        <Stamp>Settled</Stamp>
      </View>
      <Tear />
      {/* Screen readers skip the stamp, so this says it in words. */}
      <View accessible accessibilityLiveRegion="polite">
        <ThemedText type="strong">{words}</ThemedText>
        <ThemedText type="small">Not right? Either of you can undo it.</ThemedText>
      </View>
      <UndoButton id={id} onChanged={onChanged} />
    </>
  );
}

/** Takes a payment back. Asks twice, because the debt comes back for both people. `id` is null until it has loaded. */
function UndoButton({ id, onChanged }: { id: string | null; onChanged: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const { run, busy, error } = useAction(onChanged);

  function undo() {
    if (!id) return;
    if (!confirming) return setConfirming(true);
    setConfirming(false);
    run(() => undoSettlement(id));
  }

  return (
    <>
      <Button
        title={confirming ? 'Tap again to undo' : 'Undo payment'}
        icon="undo"
        variant={confirming ? 'danger' : 'secondary'}
        onPress={undo}
        busy={busy}
        disabled={!id}
      />
      <ErrorText>{error}</ErrorText>
    </>
  );
}

type OtherPaymentsProps = { payments: Payment[]; people: Person[]; nameOf: (userId: string) => string };

/** Payments between other friends. Nothing for you to do, so they're written on the desk. */
export function OtherPayments({ payments, people, nameOf }: OtherPaymentsProps) {
  if (payments.length === 0) return null;
  const face = (userId: string) => <Avatar person={people.find((person) => person.userId === userId)} size={30} />;
  return (
    <Section title="Between the others">
      <Ledger items={payments} keyOf={billKey} show={OTHERS_SHOWN} what="payments">
        {(payment) => {
          const words = `${nameOf(payment.from)} pays ${nameOf(payment.to)}`;
          return (
            <View style={styles.row} accessible accessibilityLabel={`${words} ${formatInr(payment.amountPaise)}`}>
              <View style={styles.faces}>
                {face(payment.from)}
                <Icon name="arrow_forward" size={18} color="textSecondary" />
                {face(payment.to)}
              </View>
              <ThemedText style={styles.grow}>{words}</ThemedText>
              <ThemedText type="figure">{formatInr(payment.amountPaise)}</ThemedText>
            </View>
          );
        }}
      </Ledger>
    </Section>
  );
}

/** Recorded payments, newest first. Either side can undo one, for example if no money arrived. */
export function PastPayments({ settlements, me, nameOf, onChanged }: Shared & { settlements: Settlement[] }) {
  if (settlements.length === 0) return null;
  const canUndo = (settlement: Settlement) => !settlement.undoneBy && (settlement.paidBy === me || settlement.paidTo === me);
  // The arrow's space is kept in every row or in none, so the amounts stay in one line.
  const arrows = settlements.some(canUndo);
  return (
    <Section title="Payments">
      <Ledger items={settlements} keyOf={(settlement) => settlement.id} show={PAYMENTS_SHOWN} what="payments">
        {(settlement) => <PaymentRow settlement={settlement} canUndo={canUndo(settlement)} arrows={arrows} me={me} nameOf={nameOf} onChanged={onChanged} />}
      </Ledger>
    </Section>
  );
}

type PaymentRowProps = Shared & { settlement: Settlement; canUndo: boolean; arrows: boolean };

function PaymentRow({ settlement, canUndo, arrows, me, nameOf, onChanged }: PaymentRowProps) {
  const [open, setOpen] = useState(false);

  const at = new Date(settlement.createdAt);
  const undoneBy = settlement.undoneBy === me ? 'you' : settlement.undoneBy ? nameOf(settlement.undoneBy) : null;
  const words = `${nameOf(settlement.paidBy)} paid ${settlement.paidTo === me ? 'you' : nameOf(settlement.paidTo)}`;
  const detail = `${settlement.method === 'upi' ? 'UPI' : 'Cash'}${undoneBy ? `, undone by ${undoneBy}` : ''}`;
  const amount = formatInr(settlement.amountPaise);

  return (
    <View style={styles.payment}>
      <Pressable
        accessible
        accessibilityRole={canUndo ? 'button' : undefined}
        accessibilityLabel={`${words} ${amount}, ${detail}, ${at.toLocaleDateString('en-IN', { day: 'numeric', month: 'long' })}`}
        aria-expanded={canUndo ? open : undefined}
        disabled={!canUndo}
        onPress={() => setOpen(!open)}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        <DayMark at={at} />
        <View style={styles.grow}>
          <ThemedText themeColor={undoneBy ? 'textSecondary' : 'text'}>{words}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {detail}
          </ThemedText>
        </View>
        <ThemedText type="figure" themeColor={undoneBy ? 'textSecondary' : 'text'} style={undoneBy ? styles.undone : undefined}>
          {amount}
        </ThemedText>
        {arrows ? <View style={styles.arrow}>{canUndo ? <Icon name={open ? 'expand_less' : 'expand_more'} color="textSecondary" /> : null}</View> : null}
      </Pressable>
      {open && canUndo ? <UndoButton id={settlement.id} onChanged={onChanged} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two + Spacing.half, minHeight: MinTap },
  grow: { flex: 1 },
  faces: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  // Side by side if the words fit, one under the other if the phone's text is large.
  pair: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  half: { flexGrow: 1 },
  // Room for the stamp under the amount. On top of a long one, neither could be read.
  stamped: { paddingBottom: 42 },
  payment: { gap: Spacing.two },
  arrow: { width: 24 },
  pressed: { opacity: 0.6 },
  undone: { textDecorationLine: 'line-through' },
});
