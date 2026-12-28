import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Radius, Spacing } from '@/constants/theme';
import { useMotion } from '@/hooks/use-motion';
import { useTheme } from '@/hooks/use-theme';

const breathe = { from: { opacity: 1 }, to: { opacity: 0.55 } };

/** Blank slips of paper where the real ones are about to be. */
export function Loading({ slips = 2 }: { slips?: number }) {
  const theme = useTheme();
  const { reduced } = useMotion();
  const line = (width: `${number}%`) => <View style={[styles.line, { width, backgroundColor: theme.line }]} />;
  return (
    <Animated.View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading"
      style={[styles.stack, reduced ? null : { animationName: breathe, animationDuration: 800, animationIterationCount: 'infinite', animationDirection: 'alternate' }]}>
      {Array.from({ length: slips }, (_, index) => (
        <View key={index} style={[styles.slip, { backgroundColor: theme.white, boxShadow: theme.shadow }]}>
          {line(index === 0 ? '70%' : '45%')}
          {line('90%')}
          {index === 0 ? line('60%') : null}
        </View>
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: Spacing.three },
  slip: { gap: Spacing.three, padding: 18, paddingVertical: Spacing.four, borderRadius: Radius.paper },
  line: { height: 12, borderRadius: Radius.paper },
});
