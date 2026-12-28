import { useReducedMotion } from 'react-native-reanimated';

import { Motion } from '@/constants/theme';

/**
 * How long things take to move, or no time at all for someone who has asked their phone for less motion.
 * Reanimated turns off `withTiming` for them by itself, but not style transitions, so every duration comes from here.
 */
export function useMotion(): { quick: number; move: number; reduced: boolean } {
  const reduced = useReducedMotion();
  return reduced ? { quick: 0, move: 0, reduced } : { ...Motion, reduced };
}
