import { Link, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { cubicBezier, Easing, Keyframe } from 'react-native-reanimated';

import { Faces } from '@/components/avatar';
import { Icon } from '@/components/icon';
import { Card } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { MinTap, Motion, PaperPadding, Radius, Spacing, type Paper } from '@/constants/theme';
import { useMotion } from '@/hooks/use-motion';
import { SurfaceProvider, useTheme } from '@/hooks/use-theme';
import type { Person } from '@/lib/people';

export type Slip = {
  key: string;
  paper: Paper;
  /** Whose slip it is. */
  from: Person[];
  /** Why it's here, such as "Asha nudged you". Printed across the top. */
  why: string;
  /** A friend nudged you about it, so it says so even while it's underneath. */
  chased?: boolean;
  /** What it says while it's underneath. */
  title: string;
  /** An amount beside the title, while it's underneath. */
  amount?: string;
  /** Where "See the plan" goes, for a slip with more to it. */
  more?: { label: string; href: Href };
  /** Goes there instead of coming to the top. */
  opens?: Href;
  front: ReactNode;
};

/** How many can stick out before the rest wait behind "more". */
const EDGES_SHOWN = 3;

// Not an `entering` animation: in a browser, Reanimated takes the slip out of the page's layout when one ends.
const comeUp = { from: { transform: [{ translateY: 44 }] }, to: { transform: [{ translateY: 0 }] } };
/** Follows the phone's reduced motion setting by itself. */
const handedOver = new Keyframe({
  0: { opacity: 1, transform: [{ translateX: 0 }, { translateY: 0 }, { rotate: '0deg' }] },
  100: { opacity: 0, transform: [{ translateX: 420 }, { translateY: -30 }, { rotate: '9deg' }], easing: Easing.in(Easing.quad) },
}).duration(Motion.move);

/**
 * Slips in a pile. The first one is on top and can be dealt with there. The others stick out underneath, and
 * come up when tapped. `done` is one that has just been answered: it leaves to the side, like handing it over.
 */
export function Pile({ slips, done, onOpen }: { slips: Slip[]; done: string | null; onOpen: (href: Href) => void }) {
  const [picked, setPicked] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const { move } = useMotion();
  const top = slips.find((slip) => slip.key === picked) ?? slips[0];
  if (!top) return null;

  const under = slips.filter((slip) => slip !== top);
  // Hiding a single slip behind "1 more" would take as much room as showing it.
  const shown = showAll || under.length <= EDGES_SHOWN + 1 ? under : under.slice(0, EDGES_SHOWN);
  const hidden = under.length - shown.length;
  // The first slip is already there when you open Home. Only a slip that takes over comes up.
  const cameUp = move > 0 && (picked !== null || done !== null);

  return (
    <View>
      <Animated.View
        key={top.key}
        exiting={done === top.key ? handedOver : undefined}
        style={[styles.top, cameUp && { animationName: comeUp, animationDuration: move, animationTimingFunction: cubicBezier(0.2, 0.8, 0.2, 1) }]}>
        <Band slip={top} />
        <Card paper={top.paper}>{top.front}</Card>
      </Animated.View>
      {shown.map((slip, index) => (
        <Edge
          key={slip.key}
          paper={slip.paper}
          depth={index}
          label={[slip.title, slip.amount, slip.chased ? `. ${slip.why}` : null].filter(Boolean).join(' ')}
          onPress={() => (slip.opens ? onOpen(slip.opens) : setPicked(slip.key))}
          opens={!!slip.opens}>
          <Faces people={slip.from} size={28} />
          <View style={styles.grow}>
            <ThemedText type="strong" numberOfLines={2}>
              {slip.title}
            </ThemedText>
            {slip.chased ? <ThemedText type="small">{slip.why}</ThemedText> : null}
          </View>
          {slip.amount ? <ThemedText type="figure">{slip.amount}</ThemedText> : null}
        </Edge>
      ))}
      {hidden > 0 ? (
        <Edge paper="white" depth={shown.length} label={`${hidden} more`} onPress={() => setShowAll(true)} opens={false}>
          <ThemedText type="strong" style={styles.grow}>
            {hidden} more
          </ThemedText>
        </Edge>
      ) : null}
    </View>
  );
}

/** The top of the slip, printed solid in the group's colour. It's the most of that colour on Home, so it's what you see first. */
function Band({ slip }: { slip: Slip }) {
  const theme = useTheme();
  const band = (
    <View style={[styles.band, { backgroundColor: theme.spot }]}>
      <Faces people={slip.from} size={28} />
      <ThemedText type="strong" themeColor="onSpot" numberOfLines={2} style={styles.grow}>
        {slip.why}
      </ThemedText>
      {slip.more ? (
        <>
          <ThemedText type="smallBold" themeColor="onSpot">
            {slip.more.label}
          </ThemedText>
          <Icon name="chevron_right" color="onSpot" />
        </>
      ) : null}
    </View>
  );
  if (!slip.more) return band;
  return (
    <View style={styles.over}>
      <Link href={slip.more.href} asChild>
        <Pressable accessibilityRole="link" accessibilityLabel={`${slip.why}. ${slip.more.label}`}>
          {band}
        </Pressable>
      </Link>
    </View>
  );
}

type EdgeProps = { paper: Paper; depth: number; label: string; onPress: () => void; opens: boolean; children: ReactNode };

/** The strip of a slip that sticks out from under the ones above it. */
function Edge({ paper, depth, label, onPress, opens, children }: EdgeProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole={opens ? 'link' : 'button'}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.edge, { zIndex: 9 - depth, backgroundColor: theme[paper], boxShadow: theme.shadow }, pressed && styles.pressed]}>
      <SurfaceProvider value={paper}>
        <View style={styles.edgeRow}>
          {children}
          <Icon name={opens ? 'chevron_right' : 'expand_less'} />
        </View>
      </SurfaceProvider>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  top: { zIndex: 10 },
  over: { zIndex: 1 },
  band: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    // The last bit is tucked under the paper, and the rest is still big enough to tap.
    minHeight: MinTap + Radius.paper,
    paddingTop: Spacing.one,
    paddingBottom: Radius.paper + Spacing.one,
    paddingLeft: PaperPadding,
    paddingRight: Spacing.two + Spacing.one,
    borderTopLeftRadius: Radius.paper,
    borderTopRightRadius: Radius.paper,
    // Covers the paper's own rounded corners.
    marginBottom: -Radius.paper,
    zIndex: 1,
  },
  // Tucked in under the slip above, so its top corners don't show.
  edge: { marginTop: -Spacing.one, paddingTop: Spacing.one, paddingLeft: PaperPadding, paddingRight: Spacing.two + Spacing.one, borderRadius: Radius.paper },
  edgeRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 52, paddingVertical: Spacing.one },
  grow: { flex: 1 },
  pressed: { opacity: 0.85 },
});
