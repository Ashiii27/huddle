import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import type { Picture } from '@/lib/avatars';

type AvatarProps = { person: { name: string; avatar: Picture | null } | undefined; size?: number };

/** Someone's picture, or their initial. Their name is always written next to it, so screen readers skip this. */
export function Avatar({ person, size = 40 }: AvatarProps) {
  const theme = useTheme();
  const round = { width: size, height: size, borderRadius: size / 2 };
  if (person?.avatar) return <Image source={person.avatar} style={round} contentFit="cover" accessible={false} aria-hidden />;
  return (
    <View style={[styles.initial, round, { backgroundColor: theme.backgroundSelected }]} aria-hidden>
      <ThemedText style={{ fontSize: size * 0.45, lineHeight: size * 0.6 }}>{[...(person?.name ?? '?')][0].toUpperCase()}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  initial: { alignItems: 'center', justifyContent: 'center' },
});
