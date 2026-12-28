import { NativeTabs } from 'expo-router/native-tabs';

import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Android's own tab bar, in our colours: the current tab is marked in the group's. */
export default function AppTabs() {
  const theme = useTheme();
  const label = { fontFamily: Fonts.semiBold, fontSize: 13 };

  return (
    <NativeTabs
      backgroundColor={theme.deskDeep}
      indicatorColor={theme.spot}
      rippleColor={theme.desk}
      iconColor={{ default: theme.textSecondary, selected: theme.onSpot }}
      labelVisibilityMode="labeled"
      labelStyle={{ default: { ...label, color: theme.textSecondary }, selected: { ...label, color: theme.text } }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="house" md="home" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="plans">
        <NativeTabs.Trigger.Label>Plans</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="calendar" md="event" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="money">
        <NativeTabs.Trigger.Label>Money</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="indianrupeesign" md="currency_rupee" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="hangout">
        <NativeTabs.Trigger.Label>Hangout</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.3" md="groups" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
