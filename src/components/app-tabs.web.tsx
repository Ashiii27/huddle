import { Tabs, TabList, TabSlot, TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import type { IconName } from '@/constants/icons';
import { Breakpoints, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const TABS = [
  { name: 'home', href: '/', label: 'Home', icon: 'home' },
  { name: 'plans', href: '/plans', label: 'Plans', icon: 'event' },
  { name: 'money', href: '/money', label: 'Money', icon: 'currency_rupee' },
  { name: 'hangout', href: '/hangout', label: 'Hangout', icon: 'groups' },
] as const;

/** The tab bar in a browser: under your thumb on a phone, folder tabs along the top on anything wider. */
export default function AppTabs() {
  const theme = useTheme();
  const wide = useWindowDimensions().width >= Breakpoints.tablet;

  const slot = <TabSlot key="page" style={styles.page} />;
  const bar = (
    <TabList key="bar" style={StyleSheet.flatten([wide ? styles.folders : styles.thumbBar, { backgroundColor: theme.deskDeep }])}>
      {TABS.map(({ name, href, label, icon }) => (
        <TabTrigger key={name} name={name} href={href} asChild>
          <TabButton label={label} icon={icon} wide={wide} />
        </TabTrigger>
      ))}
    </TabList>
  );
  return <Tabs style={styles.page}>{wide ? [bar, slot] : [slot, bar]}</Tabs>;
}

type TabButtonProps = Omit<TabTriggerSlotProps, 'ref'> &
  Pick<ComponentProps<typeof Pressable>, 'ref'> & { label: string; icon: IconName; wide: boolean };

/** One tab. The current one is marked in the group's colour on a phone, and opens into the page on a big screen. */
function TabButton({ label, icon, wide, isFocused, ...props }: TabButtonProps) {
  const theme = useTheme();
  const writing = isFocused ? 'text' : 'textSecondary';
  return (
    <Pressable {...props} accessibilityLabel={label} style={wide ? styles.folderSpace : styles.thumbSpace}>
      <View style={[wide ? styles.folder : styles.thumb, isFocused && wide && { backgroundColor: theme.desk }]}>
        <View style={wide ? undefined : [styles.marker, isFocused && { backgroundColor: theme.spot }]}>
          <Icon name={icon} color={isFocused && !wide ? 'onSpot' : writing} filled={isFocused} />
        </View>
        <ThemedText type="smallBold" themeColor={writing} style={wide ? undefined : styles.thumbLabel}>
          {label}
        </ThemedText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  thumbBar: { flexDirection: 'row', height: 64 },
  thumbSpace: { flex: 1 },
  thumb: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  // The same shape and place as Android's own tab bar.
  marker: { width: 56, height: 30, borderRadius: Radius.control, alignItems: 'center', justifyContent: 'center' },
  thumbLabel: { fontSize: 13, lineHeight: 18 },
  folders: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.one, paddingTop: Spacing.two },
  folderSpace: { width: 124 },
  folder: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.two, height: 48, borderTopLeftRadius: 6, borderTopRightRadius: 6 },
});
