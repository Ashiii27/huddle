import { Text } from 'react-native';

import type { ThemeColor } from '@/constants/theme';
import { ICONS, type IconName } from '@/constants/icons';
import { useTheme } from '@/hooks/use-theme';

type IconProps = { name: IconName; size?: number; color?: ThemeColor; filled?: boolean };

/** One icon, drawn as a letter of our icon font. Screen readers skip it, so say what it means nearby. */
export function Icon({ name, size = 24, color = 'text', filled = false }: IconProps) {
  const theme = useTheme();
  return (
    <Text
      aria-hidden
      allowFontScaling={false}
      selectable={false}
      style={{ fontFamily: filled ? 'IconsFilled' : 'Icons', fontSize: size, lineHeight: size, width: size, color: theme[color] }}>
      {ICONS[name]}
    </Text>
  );
}
