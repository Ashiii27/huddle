/**
 * Works out readable colours from any group colour. Members pick the colour, so nothing here may
 * assume it's a sensible one. OKLCH describes a colour as lightness, strength and hue, so we can make
 * one darker without it turning into a different colour.
 */
type Lch = { l: number; c: number; h: number };

const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toGamma = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const channels = (hex: string) => [1, 3, 5].map((at) => toLinear(parseInt(hex.slice(at, at + 2), 16) / 255));

export function toLch(hex: string): Lch {
  const [r, g, b] = channels(hex);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const x = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const y = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, c: Math.hypot(x, y), h: Math.atan2(y, x) };
}

/** Back to hex. A colour too strong for screens is made weaker, keeping its hue and lightness. */
export function toHex({ l, c, h }: Lch): string {
  for (let strength = c; ; strength -= 0.004) {
    const chroma = Math.max(0, strength);
    const x = chroma * Math.cos(h);
    const y = chroma * Math.sin(h);
    const long = (l + 0.3963377774 * x + 0.2158037573 * y) ** 3;
    const medium = (l - 0.1055613458 * x - 0.0638541728 * y) ** 3;
    const short = (l - 0.0894841775 * x - 1.291485548 * y) ** 3;
    const rgb = [
      4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short,
      -1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short,
      -0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short,
    ];
    if (chroma > 0 && rgb.some((v) => v < -0.0005 || v > 1.0005)) continue;
    const pair = (v: number) => Math.round(toGamma(Math.min(1, Math.max(0, v))) * 255).toString(16).padStart(2, '0');
    return `#${rgb.map(pair).join('')}`.toUpperCase();
  }
}

/** How bright a colour looks, from 0 to 1. This and `contrast` are the WCAG formulas. */
export function luminance(hex: string): number {
  const [r, g, b] = channels(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
}

/** The same hue, moved darker or lighter only as far as it takes to reach `ratio` on every one of `surfaces`. */
export function readableOn(hex: string, surfaces: readonly string[], ratio: number, direction: 'darker' | 'lighter'): string {
  const { c, h, l } = toLch(hex);
  const step = direction === 'darker' ? -0.01 : 0.01;
  for (let at = l; at > 0 && at < 1; at += step) {
    const candidate = toHex({ l: at, c, h });
    if (surfaces.every((surface) => contrast(candidate, surface) >= ratio)) return candidate;
  }
  return direction === 'darker' ? '#000000' : '#FFFFFF';
}

export type Inks = {
  /** The group's colour, dark or light enough to read as text on any paper. */
  ink: string;
  /** A fainter ink for torn edges and ruled lines. Decoration only, never text. */
  inkSoft: string;
  /** The group's colour as it is, for solid areas such as buttons. */
  spot: string;
  /** Text on top of `spot`. */
  onSpot: string;
};

/** Text must reach 4.5:1 to pass WCAG AA. The bit extra covers rounding. */
const TEXT = 4.6;
/** Enough for a solid area to stand out from white paper. Its label carries the meaning. */
const AREA = 1.8;

/** Everything printed in a group's colour. `surfaces` are the papers and the desk it has to work on. */
export function groupInks(color: string, surfaces: readonly string[], dark: boolean): Inks {
  const safe = /^#[0-9a-f]{6}$/i.test(color) ? color : '#808080';
  const direction = dark ? 'lighter' : 'darker';
  const ink = readableOn(safe, surfaces, TEXT, direction);
  const { c, h } = toLch(safe);

  let spot = readableOn(safe, surfaces, dark ? 2.2 : 1, direction);
  if (!dark) spot = readableOn(spot, ['#FCFCFA'], AREA, 'darker');
  const deep = toHex({ l: 0.2, c: Math.min(c, 0.035), h });
  const onSpot = contrast(deep, spot) >= contrast('#FFFFFF', spot) ? deep : '#FFFFFF';
  // Mid-tones can sit just short of AA with either. Then the area moves, not the text.
  spot = readableOn(spot, [onSpot], TEXT, onSpot === '#FFFFFF' ? 'darker' : 'lighter');

  return { ink, inkSoft: toHex({ l: dark ? 0.6 : 0.62, c: Math.min(c, 0.09), h }), spot, onSpot };
}
