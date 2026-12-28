import { describe, expect, it } from '@jest/globals';

import { GROUP_COLORS } from '@/components/group-identity';
import { Colors, HUDDLE_COLOR, themeFor } from '@/constants/theme';
import { contrast, readableOn, toHex, toLch } from '@/lib/ink';

const AWKWARD = ['#FFFFFF', '#000000', '#FFFF00', '#00FF00', '#0000FF', '#FF00FF', '#808080', '#777777', '#FFF8E7'];
const SCHEMES = ['light', 'dark'] as const;
const SURFACES = ['desk', 'white', 'pink', 'yellow', 'green'] as const;

describe('contrast', () => {
  it('matches the WCAG examples', () => {
    expect(contrast('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrast('#777777', '#FFFFFF')).toBeCloseTo(4.48, 2);
  });
});

describe('OKLCH', () => {
  it('there and back gives the same colour', () => {
    for (const color of [...GROUP_COLORS, ...AWKWARD]) expect(toHex(toLch(color))).toBe(color);
  });

  it('keeps the hue when making a colour readable', () => {
    const orange = '#F2994A';
    const ink = readableOn(orange, ['#FFFFFF'], 4.5, 'darker');
    expect(Math.abs(toLch(ink).h - toLch(orange).h)).toBeLessThan(0.05);
  });
});

describe('the theme, for any group colour', () => {
  it.each(SCHEMES)('has readable writing on every surface in %s mode', (scheme) => {
    for (const color of [HUDDLE_COLOR, ...GROUP_COLORS, ...AWKWARD]) {
      const theme = themeFor(scheme, color);
      const failures = SURFACES.flatMap((surface) =>
        (['text', 'textSecondary', 'danger', 'ink'] as const)
          .filter((writing) => contrast(theme[writing], theme[surface]) < 4.5)
          .map((writing) => `${writing} on ${surface} for ${color}`),
      );
      expect(failures).toEqual([]);
      expect(contrast(theme.onSpot, theme.spot)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(theme.spot, theme.white)).toBeGreaterThan(1.5);
    }
  });

  it.each(SCHEMES)('has readable quiet buttons and findable boxes in %s mode', (scheme) => {
    const theme = Colors[scheme];
    expect(contrast(theme.text, theme.deskDeep)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(theme.textSecondary, theme.deskDeep)).toBeGreaterThanOrEqual(4.5);
    for (const surface of SURFACES) expect(contrast(theme.box, theme[surface])).toBeGreaterThanOrEqual(3);
  });

  it('keeps a sensible group colour exactly as it was picked', () => {
    expect(themeFor('light', '#F2994A').spot).toBe('#F2994A');
    expect(themeFor('light', '#E0A800').spot).toBe('#E0A800');
  });

  it('survives a colour that is not a colour', () => {
    expect(themeFor('light', 'orange').ink).toMatch(/^#[0-9A-F]{6}$/);
  });
});
