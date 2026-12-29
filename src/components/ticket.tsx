import { StyleSheet, View } from 'react-native';

import { RowLink } from '@/components/row-link';
import { Card } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { PaperPadding, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatTime } from '@/lib/plan-times';
import { lastTime, type Plan } from '@/lib/plans';

/** The date on a ticket's stub, like a leaf torn off a calendar. */
export function DateStub({ at }: { at: Date }) {
  const theme = useTheme();
  return (
    <View style={[styles.stub, { backgroundColor: theme.spot }]}>
      <ThemedText type="smallBold" themeColor="onSpot">
        {at.toLocaleDateString('en-IN', { weekday: 'short' })}
      </ThemedText>
      <ThemedText type="title" themeColor="onSpot" style={styles.day}>
        {at.getDate()}
      </ThemedText>
      <ThemedText type="smallBold" themeColor="onSpot">
        {at.toLocaleDateString('en-IN', { month: 'short' })}
      </ThemedText>
    </View>
  );
}

/** A confirmed plan, as a ticket: the date on the stub, the rest beside it. */
export function PlanTicket({ plan }: { plan: Plan }) {
  const when = lastTime(plan);
  const detail = [formatTime(when), plan.confirmedPlace?.place].filter(Boolean).join(' · ');
  return (
    <Card>
      <RowLink
        href={{ pathname: '/plan', params: { id: plan.id } }}
        label={`${plan.title}, ${when.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}, ${detail}`}
        lead={<DateStub at={when} />}>
        <ThemedText type="strong">{plan.title}</ThemedText>
        <ThemedText type="small">{detail}</ThemedText>
      </RowLink>
    </Card>
  );
}

const styles = StyleSheet.create({
  // The torn-off end of the ticket, right up to the edges of the paper.
  stub: { width: 72, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch', margin: -PaperPadding, marginRight: Spacing.one, paddingVertical: PaperPadding, borderTopLeftRadius: Radius.paper, borderBottomLeftRadius: Radius.paper },
  day: { lineHeight: 34 },
});
