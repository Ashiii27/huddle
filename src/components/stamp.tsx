import { StyleSheet } from 'react-native';
import Animated, { cubicBezier } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { useMotion } from '@/hooks/use-motion';
import { useTheme } from '@/hooks/use-theme';

// Every step has the same parts in the same order, or they can't be blended.
const land = {
  '0%': { opacity: 0, transform: [{ rotate: '-4deg' }, { scale: 2.1 }] },
  '55%': { opacity: 1, transform: [{ rotate: '-11deg' }, { scale: 0.94 }] },
  '100%': { opacity: 1, transform: [{ rotate: '-11deg' }, { scale: 1 }] },
};

/**
 * A rubber stamp that lands on a slip: something is finished. The only showy movement in the app, so keep it for that.
 * It sits in the bottom right corner of its parent, so leave room there, and say the same thing in words nearby.
 * `still` is for something that was finished earlier: the stamp is already there.
 */
export function Stamp({ children, still = false }: { children: string; still?: boolean }) {
  const theme = useTheme();
  const { move } = useMotion();
  return (
    <Animated.View
      aria-hidden
      pointerEvents="none"
      style={[
        styles.stamp,
        { borderColor: theme.ink },
        !still && move > 0 && { animationName: land, animationDuration: move, animationTimingFunction: cubicBezier(0.3, 0, 0.2, 1) },
      ]}>
      <ThemedText type="headline" themeColor="ink" allowFontScaling={false}>
        {children}
      </ThemedText>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  stamp: { position: 'absolute', right: 0, bottom: 0, borderWidth: 4, borderRadius: 8, paddingHorizontal: 12, paddingTop: 5, paddingBottom: 3, transform: [{ rotate: '-11deg' }, { scale: 1 }] },
});
