import { View, type ViewProps } from 'react-native';

import type { ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** A `View` filled with one of the theme's colours. The desk, unless told otherwise. */
export function ThemedView({ style, type = 'desk', ...props }: ViewProps & { type?: ThemeColor }) {
  const theme = useTheme();
  return <View style={[{ backgroundColor: theme[type] }, style]} {...props} />;
}
