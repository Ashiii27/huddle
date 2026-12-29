import { Platform } from 'react-native';

import { groupInks, type Inks } from '@/lib/ink';

/**
 * Huddle looks like bits of paper passed between friends on a desk (ADR 0017). These are the desk, the
 * four papers and the writing on them. The group's own colour is added by `themeFor`.
 */
export const Colors = {
  light: {
    desk: '#C5D0D8',
    /** Quiet buttons and the tab bar: a shade of the desk, not paper. */
    deskDeep: '#AEBCC6',
    /** Plans, and anything without a colour of its own. */
    white: '#FCFCFA',
    /** Money someone owes. */
    pink: '#F8D3DC',
    /** Questions waiting for a vote. */
    yellow: '#F8E48F',
    /** Someone's around. */
    green: '#CBE6CB',
    text: '#1B2024',
    textSecondary: '#34424C',
    danger: '#9C1717',
    /** Ruled lines on paper. */
    line: '#1B202433',
    /** Boxes you can fill in. Strong enough to find on any paper. */
    box: '#5E6B75',
    shadow: '0px 1px 0px #5B6B7640, 0px 3px 9px #2B3A4530',
  },
  dark: {
    desk: '#14181B',
    deskDeep: '#22292E',
    white: '#2C3135',
    pink: '#4A2A35',
    yellow: '#443A14',
    green: '#24402D',
    text: '#F0F2F3',
    textSecondary: '#B6C2CA',
    danger: '#FFA79E',
    line: '#FFFFFF2E',
    box: '#93A1AB',
    shadow: '0px 1px 0px #00000080, 0px 3px 9px #00000066',
  },
} as const;

export type Paper = 'white' | 'pink' | 'yellow' | 'green';
export type Theme = Record<keyof typeof Colors.light, string> & Inks & { dark: boolean };
export type ThemeColor = Exclude<keyof Theme, 'dark' | 'shadow'>;

/** Huddle's own ink, for the screens you see before you're in a group. */
export const HUDDLE_COLOR = '#0E7A5F';

/** Every colour for light or dark mode, printed in one group's colour. */
export function themeFor(scheme: 'light' | 'dark', groupColor: string = HUDDLE_COLOR): Theme {
  const base = Colors[scheme];
  const dark = scheme === 'dark';
  return { ...base, ...groupInks(groupColor, [base.desk, base.white, base.pink, base.yellow, base.green], dark), dark };
}

/** What `useFonts` loads. The files are trimmed to Latin letters: see assets/fonts/README.md. */
export const FontFiles = {
  Shrikhand: require('../../assets/fonts/Shrikhand.ttf'),
  'Mukta-Regular': require('../../assets/fonts/Mukta-Regular.ttf'),
  'Mukta-SemiBold': require('../../assets/fonts/Mukta-SemiBold.ttf'),
  'Mukta-Bold': require('../../assets/fonts/Mukta-Bold.ttf'),
  Icons: require('../../assets/fonts/Icons.ttf'),
  IconsFilled: require('../../assets/fonts/IconsFilled.ttf'),
};

/** Phones find emoji and other scripts by themselves. Browsers do better with a list. */
function family(name: keyof typeof FontFiles): string {
  return Platform.OS === 'web' ? `${name}, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", system-ui, sans-serif` : name;
}

/**
 * One name per weight, because phones older than Android 10 can't pick a weight from a family.
 * So never set `fontWeight` as well: Android would thicken an already bold font.
 */
export const Fonts = {
  /** Shrikhand: names and headings. Never amounts. */
  display: family('Shrikhand'),
  /** Mukta: everything you read, and every rupee. It has ₹ and figures that line up. */
  regular: family('Mukta-Regular'),
  semiBold: family('Mukta-SemiBold'),
  bold: family('Mukta-Bold'),
  mono: Platform.select({ ios: 'ui-monospace', web: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', default: 'monospace' }),
} as const;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

/** The margin inside a piece of paper. */
export const PaperPadding = 18;

/** Paper has nearly square corners. Only faces and the group's badge are round. */
export const Radius = { paper: 3, control: 4 } as const;

/** Milliseconds. `quick` answers a tap, `move` carries something from one place to another. */
export const Motion = { quick: 130, move: 300 } as const;

/** The smallest comfortable tap. */
export const MinTap = 44;

/** Wide enough for a desk with columns instead of one stretched page. */
export const Breakpoints = { tablet: 700, desktop: 1100 } as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 620;
/** For pages laid out in columns. The same on every tab, so the title doesn't move when you switch. */
export const MaxDeskWidth = 1180;
