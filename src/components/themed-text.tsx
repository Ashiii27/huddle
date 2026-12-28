import { StyleSheet, Text, type TextProps } from 'react-native';

import { Fonts, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ThemedTextProps = TextProps & {
  type?: keyof typeof styles;
  themeColor?: ThemeColor;
};

/** All text in the app. `type` picks the font and size, so never set a `fontWeight` on top. */
export function ThemedText({ style, type = 'default', themeColor, ...rest }: ThemedTextProps) {
  const theme = useTheme();
  return <Text style={[{ color: theme[themeColor ?? 'text'] }, styles[type], style]} {...rest} />;
}

const styles = StyleSheet.create({
  /** The name of a screen or the group. One per screen. */
  title: { fontFamily: Fonts.display, fontSize: 32, lineHeight: 40 },
  /** What a big piece of paper is about. */
  headline: { fontFamily: Fonts.display, fontSize: 26, lineHeight: 32 },
  /** The name of a section or a small piece of paper. */
  heading: { fontFamily: Fonts.display, fontSize: 19, lineHeight: 26 },
  default: { fontFamily: Fonts.regular, fontSize: 17, lineHeight: 24 },
  strong: { fontFamily: Fonts.semiBold, fontSize: 17, lineHeight: 24 },
  small: { fontFamily: Fonts.regular, fontSize: 15, lineHeight: 20 },
  smallBold: { fontFamily: Fonts.semiBold, fontSize: 15, lineHeight: 20 },
  /** The one amount a screen is about. */
  amount: { fontFamily: Fonts.bold, fontSize: 56, lineHeight: 64, letterSpacing: -1 },
  /** Amounts in a list. The figures are all one width, so they line up. */
  figure: { fontFamily: Fonts.semiBold, fontSize: 17, lineHeight: 24, fontVariant: ['tabular-nums'] },
  code: { fontFamily: Fonts.mono, fontSize: 13, lineHeight: 20 },
});
