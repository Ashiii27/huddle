import { Card, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';

/** Hangout Planner (Phase 1): availability, best slot, votes with deadlines, confirm. */
export default function PlansScreen() {
  return (
    <Screen title="Plans" subtitle="Kill the “when are you free?” loop.">
      <Card title="Plan something">
        <ThemedText type="small" themeColor="textSecondary">
          Create a plan, collect availability, vote on where, then confirm.
        </ThemedText>
      </Card>
    </Screen>
  );
}
