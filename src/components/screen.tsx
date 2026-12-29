import { HeaderHeightContext } from 'expo-router/react-navigation';
import { useContext, type ReactNode } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, Breakpoints, MaxContentWidth, MaxDeskWidth, PaperPadding, Radius, Spacing, type Paper } from '@/constants/theme';
import { useKeyboardOverlap } from '@/hooks/use-keyboard-overlap';
import { SurfaceProvider, useSurface, useTheme } from '@/hooks/use-theme';

type ScreenProps = {
  title: string;
  subtitle?: string;
  /** A button in the top corner. */
  action?: ReactNode;
  /** Something that matters more than the title, such as a photo. It goes above it. */
  lead?: ReactNode;
  /** May spread over the whole desk on a big screen. For pages laid out in `Columns`. */
  wide?: boolean;
  children?: ReactNode;
};

/** Longer names than this are written smaller, or they'd fill the top of a phone. */
const LONG_TITLE = 22;

/** Shared page shell: the desk, safe area, a sensible width, title and subtitle. */
export function Screen({ title, subtitle, action, lead, wide = false, children }: ScreenProps) {
  const maxWidth = useIsDesktop() && wide ? MaxDeskWidth : MaxContentWidth;
  const headerHeight = useContext(HeaderHeightContext) ?? 0;
  const { ref, onLayout, overlap } = useKeyboardOverlap();
  return (
    <ThemedView style={styles.container}>
      {/* Never the bottom: some phones count the keyboard as part of it. The page ends with more space than it needs anyway. */}
      <SafeAreaView style={styles.safeArea} edges={headerHeight > 0 ? ['left', 'right'] : ['top', 'left', 'right']}>
        <View ref={ref} onLayout={onLayout} collapsable={false} style={[styles.fill, { paddingBottom: overlap }]}>
          <ScrollView contentContainerStyle={[styles.content, { maxWidth }, headerHeight === 0 && styles.top]} keyboardShouldPersistTaps="handled">
            {lead}
            <View style={styles.header}>
              <View style={styles.fill}>
                <ThemedText type={title.length > LONG_TITLE ? 'headline' : 'title'} accessibilityRole="header">
                  {title}
                </ThemedText>
                {subtitle ? <ThemedText themeColor="textSecondary">{subtitle}</ThemedText> : null}
              </View>
              {action}
            </View>
            {children}
          </ScrollView>
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

type CardProps = {
  title?: string;
  /** What kind of thing it is: money is pink, a question is yellow, someone being around is green. */
  paper?: Paper;
  children?: ReactNode;
};

/** A piece of paper on the desk. For things you can act on. Use `Section` for everything else. */
export function Card({ title, paper = 'white', children }: CardProps) {
  const theme = useTheme();
  return (
    <SurfaceProvider value={paper}>
      <View style={[styles.card, { backgroundColor: theme[paper], boxShadow: theme.shadow }]}>
        {title ? (
          <ThemedText type="heading" accessibilityRole="header">
            {title}
          </ThemedText>
        ) : null}
        {children}
      </View>
    </SurfaceProvider>
  );
}

/** A heading written on the desk, and what belongs under it. */
export function Section({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <View style={styles.section}>
      <ThemedText type="heading" accessibilityRole="header">
        {title}
      </ThemedText>
      {children}
    </View>
  );
}

/** For deleting and leaving: at the end of the page, well away from anything you'd tap often. */
export function Apart({ children }: { children: ReactNode }) {
  return <View style={styles.apart}>{children}</View>;
}

/** Whether there's room to lay things out in columns. */
export function useIsDesktop(): boolean {
  return useWindowDimensions().width >= Breakpoints.desktop;
}

/**
 * Side by side on a big screen, one after the other on anything smaller. The first column is the important one.
 * `headings` are the columns that start with a `Section`. The rest start with paper, and this lines their tops up.
 */
export function Columns({ children, headings = [1, 2] }: { children: ReactNode[]; headings?: number[] }) {
  const desktop = useIsDesktop();
  return (
    <View style={desktop ? styles.columns : styles.stacked}>
      {children.map((child, index) => (
        <View key={index} style={[styles.stacked, desktop && (index === 0 ? styles.mainColumn : styles.column), desktop && headings.includes(index) && styles.raised]}>
          {child}
        </View>
      ))}
    </View>
  );
}

/** Where a slip tears off: a dashed line with a hole punched at each end. Only inside a `Card`. */
export function Tear() {
  const theme = useTheme();
  // Paper always lies on the desk, so a hole shows the desk.
  const hole = [styles.hole, { backgroundColor: theme.desk }];
  return (
    <View style={styles.tear} aria-hidden>
      {/* Android only draws dashes on a border with four equal sides, so three of them are clipped off. */}
      <View style={styles.dashes}>
        <View style={[styles.dashedBox, { borderColor: theme.inkSoft }]} />
      </View>
      <View style={[hole, styles.leftHole]} />
      <View style={[hole, styles.rightHole]} />
    </View>
  );
}

/** A ruled line between rows, on paper or on the desk. */
export function Rule() {
  const theme = useTheme();
  const surface = useSurface();
  return <View style={{ height: 1, backgroundColor: surface === 'desk' ? theme.deskDeep : theme.line }} />;
}

const HOLE = 18;

const styles = StyleSheet.create({
  container: { flex: 1 },
  fill: { flex: 1 },
  safeArea: { flex: 1 },
  content: {
    width: '100%',
    alignSelf: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    paddingBottom: BottomTabInset + Spacing.five,
  },
  top: { paddingTop: Spacing.three },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.two },
  card: { gap: Spacing.two, padding: PaperPadding, borderRadius: Radius.paper },
  section: { gap: Spacing.two, paddingTop: Spacing.two },
  apart: { gap: Spacing.two, paddingTop: Spacing.five },
  stacked: { gap: Spacing.three },
  columns: { flexDirection: 'row', gap: Spacing.four, alignItems: 'flex-start' },
  mainColumn: { width: 464 },
  column: { flex: 1 },
  // A section pads its top to stand off from what's above. At the top of a column there's nothing above.
  raised: { marginTop: -Spacing.two },
  tear: { height: HOLE, justifyContent: 'center', marginHorizontal: -PaperPadding },
  dashes: { height: 2, overflow: 'hidden', marginHorizontal: HOLE / 2 + Spacing.one },
  dashedBox: { height: 8, borderWidth: 2, borderStyle: 'dashed' },
  hole: { position: 'absolute', width: HOLE, height: HOLE, borderRadius: HOLE / 2 },
  leftHole: { left: -HOLE / 2 },
  rightHole: { right: -HOLE / 2 },
});
