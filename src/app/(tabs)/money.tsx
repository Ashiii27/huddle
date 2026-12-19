import { Card, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { formatInr } from '@/lib/money';

/** Shared Money (Phase 1): expenses, balances, debt simplification, UPI settle-up. */
export default function MoneyScreen() {
  return (
    <Screen title="Money" subtitle="Split bills and settle up over UPI.">
      <Card title="Your balance">
        <ThemedText type="subtitle">{formatInr(0)}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">You&apos;re all settled up.</ThemedText>
      </Card>
      <Card title="Add expense">
        <ThemedText type="small" themeColor="textSecondary">Equal or custom splits, with an optional receipt photo.</ThemedText>
      </Card>
    </Screen>
  );
}
