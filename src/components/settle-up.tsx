import * as Linking from 'expo-linking';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Button, ErrorText } from '@/components/form';
import { NudgeButton } from '@/components/nudge-button';
import { Card } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import type { GroupMoney } from '@/lib/expenses';
import { successHaptic } from '@/lib/haptics';
import { buildUpiLink, formatInr, isUpiId, simplifyDebts, type Payment } from '@/lib/money';
import { nudgedToPay, nudgeToPay, type Nudge } from '@/lib/nudges';
import type { Person } from '@/lib/people';
import { useSession } from '@/lib/session';
import { createSettlement, undoSettlement, type PaymentMethod, type Settlement } from '@/lib/settlements';

type Shared = { me: string; nameOf: (userId: string) => string; onChanged: () => void };

type SettleUpProps = Shared & { money: GroupMoney; nudges: Nudge[]; onNudged: () => void };

/** The fewest payments that clear every balance. You can act on the ones you're part of. */
export function SettleUpCard({ money, nudges, me, nameOf, onChanged, onNudged }: SettleUpProps) {
  const payments = simplifyDebts(money.balances);
  if (payments.length === 0) return null;
  const isMine = (payment: Payment) => payment.from === me || payment.to === me;
  const people = new Map(money.people.map((person) => [person.userId, person]));

  return (
    <Card title="Settle up">
      {payments.filter(isMine).map((payment) => (
        <MyPayment
          key={`${payment.from}-${payment.to}-${payment.amountPaise}`}
          payment={payment}
          payee={people.get(payment.to)}
          me={me}
          nameOf={nameOf}
          onChanged={onChanged}
          nudged={nudgedToPay(nudges, me, payment.from, new Date())}
          onNudged={onNudged}
        />
      ))}
      {payments
        .filter((payment) => !isMine(payment))
        .map((payment) => (
          <View key={`${payment.from}-${payment.to}`} style={styles.row}>
            <ThemedText type="small" themeColor="textSecondary" style={styles.grow}>
              {nameOf(payment.from)} pays {nameOf(payment.to)}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {formatInr(payment.amountPaise)}
            </ThemedText>
          </View>
        ))}
    </Card>
  );
}

type MyPaymentProps = Shared & { payment: Payment; payee: Person | undefined; nudged: boolean; onNudged: () => void };

/**
 * One payment to or from you. UPI apps don't report back whether a payment went through, so
 * paying and recording it are separate steps.
 */
function MyPayment({ payment, payee, me, nameOf, onChanged, nudged, onNudged }: MyPaymentProps) {
  const { group } = useSession();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<PaymentMethod | null>(null);
  const [error, setError] = useState<string | null>(null);

  const paying = payment.from === me;
  const upiId = payee?.upiId;
  const other = nameOf(paying ? payment.to : payment.from);

  async function openUpiApp() {
    if (!payee || !upiId) return;
    setError(null);
    const link = buildUpiLink({ vpa: upiId, name: payee.realName, amountPaise: payment.amountPaise, note: 'Huddle' });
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
      onChanged();
    } catch (recordError) {
      setError((recordError as { message?: string }).message ?? 'Could not record the payment.');
    }
    setBusy(null);
  }

  return (
    <View style={styles.item}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={({ pressed }) => [styles.row, styles.tappable, pressed && styles.pressed]}>
        <ThemedText style={styles.grow}>{paying ? `You pay ${other}` : `${other} pays you`}</ThemedText>
        <ThemedText>
          {formatInr(payment.amountPaise)} {open ? '⌃' : '›'}
        </ThemedText>
      </Pressable>
      {!paying && group ? (
        <NudgeButton name={other} nudged={nudged} onNudge={() => nudgeToPay(group.id, payment.from)} onDone={onNudged} />
      ) : null}
      {open ? (
        <>
          {paying && payee && upiId && isUpiId(upiId) ? (
            <>
              <ThemedText type="small" themeColor="textSecondary" selectable>
                UPI ID: {upiId} ({payee.realName})
              </ThemedText>
              <Button title="Pay with a UPI app" onPress={openUpiApp} color={group?.color} />
            </>
          ) : paying ? (
            <ThemedText type="small" themeColor="textSecondary">
              {other} hasn&apos;t added a UPI ID yet. They can add one in the Hangout tab, under settings.
            </ThemedText>
          ) : null}
          <ThemedText type="small" themeColor="textSecondary">
            {paying ? "Once you've paid, record it here:" : 'Got the money? Record it here:'}
          </ThemedText>
          <Button
            title={paying ? 'I paid by UPI' : 'Received by UPI'}
            variant="secondary"
            onPress={() => record('upi')}
            busy={busy === 'upi'}
            disabled={busy !== null}
          />
          <Button
            title={paying ? 'I paid in cash' : 'Received in cash'}
            variant="secondary"
            onPress={() => record('cash')}
            busy={busy === 'cash'}
            disabled={busy !== null}
          />
          <ErrorText>{error}</ErrorText>
        </>
      ) : null}
    </View>
  );
}

/** Recorded payments, newest first. Either side can undo one, for example if no money arrived. */
export function PaymentsCard({ settlements, me, nameOf, onChanged }: Shared & { settlements: Settlement[] }) {
  if (settlements.length === 0) return null;
  return (
    <Card title="Payments">
      {settlements.map((settlement) => (
        <PaymentRow key={settlement.id} settlement={settlement} me={me} nameOf={nameOf} onChanged={onChanged} />
      ))}
    </Card>
  );
}

function PaymentRow({ settlement, me, nameOf, onChanged }: Shared & { settlement: Settlement }) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canUndo = !settlement.undoneBy && (settlement.paidBy === me || settlement.paidTo === me);
  const date = new Date(settlement.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  const paidTo = settlement.paidTo === me ? 'you' : nameOf(settlement.paidTo);
  const undoneBy = settlement.undoneBy === me ? 'you' : settlement.undoneBy ? nameOf(settlement.undoneBy) : null;

  async function undo() {
    if (!confirming) return setConfirming(true);
    setBusy(true);
    setError(null);
    try {
      await undoSettlement(settlement.id);
      onChanged();
    } catch (undoError) {
      setError((undoError as { message?: string }).message ?? 'Could not undo the payment.');
    }
    setBusy(false);
  }

  function toggle() {
    setConfirming(false);
    setOpen(!open);
  }

  return (
    <View style={styles.item}>
      <Pressable
        accessibilityRole={canUndo ? 'button' : undefined}
        accessibilityState={canUndo ? { expanded: open } : undefined}
        disabled={!canUndo}
        onPress={toggle}
        style={({ pressed }) => [styles.row, styles.tappable, pressed && styles.pressed]}>
        <View style={styles.grow}>
          <ThemedText themeColor={undoneBy ? 'textSecondary' : 'text'}>
            {nameOf(settlement.paidBy)} paid {paidTo}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {settlement.method === 'upi' ? 'UPI' : 'Cash'} · {date}
            {undoneBy ? ` · undone by ${undoneBy}` : ''}
          </ThemedText>
        </View>
        <ThemedText themeColor={undoneBy ? 'textSecondary' : 'text'} style={undoneBy ? styles.undone : undefined}>
          {formatInr(settlement.amountPaise)}
        </ThemedText>
      </Pressable>
      {open && canUndo ? (
        <>
          <ErrorText>{error}</ErrorText>
          <Button title={confirming ? 'Tap again to undo' : 'Undo payment'} variant="danger" onPress={undo} busy={busy} />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  tappable: { minHeight: 44 },
  grow: { flex: 1 },
  item: { gap: Spacing.two },
  pressed: { opacity: 0.7 },
  undone: { textDecorationLine: 'line-through' },
});
