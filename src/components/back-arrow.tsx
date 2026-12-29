import { router } from 'expo-router';
import { HeaderBackButton } from 'expo-router/react-navigation';
import type { ComponentProps } from 'react';
import { StyleSheet } from 'react-native';

import { MinTap } from '@/constants/theme';

type BackArrowProps = Pick<ComponentProps<typeof HeaderBackButton>, 'tintColor' | 'href'> & { canGoBack?: boolean };

/** The arrow at the top of a page in a browser. The router's own is too small for a thumb. Phones draw theirs themselves. */
export function BackArrow({ canGoBack, tintColor, href }: BackArrowProps) {
  if (!canGoBack) return null;
  return <HeaderBackButton tintColor={tintColor} href={href} accessibilityLabel="Go back" onPress={router.back} style={styles.tap} />;
}

const styles = StyleSheet.create({
  tap: { minWidth: MinTap, minHeight: MinTap, alignItems: 'center', justifyContent: 'center' },
});
