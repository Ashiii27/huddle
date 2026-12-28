import { createContext, useContext, type ReactNode } from 'react';

import { themeFor, type Paper, type Theme } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

const ThemeContext = createContext<Theme>(themeFor('light'));
const SurfaceContext = createContext<Paper | 'desk'>('desk');

/**
 * Prints everything inside in this group's colour. The whole app sits in one. A second one inside it
 * previews another colour, such as the group you're about to join.
 */
export function InkProvider({ color, children }: { color?: string | null; children: ReactNode }) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const theme = themeFor(scheme, color ?? undefined);
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

/** The current colours: light or dark, in the group's ink. */
export function useTheme(): Theme {
  return useContext(ThemeContext);
}

/** Tells everything inside which paper it's on. `Card` does this, so buttons on it can match. */
export const SurfaceProvider = SurfaceContext.Provider;

export function useSurface(): Paper | 'desk' {
  return useContext(SurfaceContext);
}
