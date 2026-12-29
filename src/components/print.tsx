import { Image } from 'expo-image';
import { Link } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { timeLeft, type Photo } from '@/lib/photos';

/** The paper a photo is printed on. White in the dark too: that's how it stays a photo. */
export function PrintPaper({ tilt = 0, children }: { tilt?: number; children: ReactNode }) {
  const theme = useTheme();
  return <View style={[styles.paper, { boxShadow: theme.shadow }, tilt !== 0 && { transform: [{ rotate: `${tilt}deg` }] }]}>{children}</View>;
}

/** What's written on a print. Always dark, because the paper is always white. */
export function PrintText({ children, strong, lines, roomy }: { children: ReactNode; strong?: boolean; lines?: number; /** Space above it, straight under a picture. */ roomy?: boolean }) {
  return (
    <ThemedText type={strong ? 'smallBold' : 'small'} numberOfLines={lines} style={[styles.text, roomy && styles.gap]}>
      {children}
    </ThemedText>
  );
}

type PrintProps = { photo: Photo; nameOf: (userId: string) => string; now: Date; /** Where it is in the row, so neighbours lean different ways. */ index: number };

/** A photo from today, as a print lying on the desk. Tap it to open it. */
export function Print({ photo, nameOf, now, index }: PrintProps) {
  const name = nameOf(photo.author);
  const left = photo.expiresAt ? timeLeft(photo.expiresAt, now) : null;
  return (
    <Link href={{ pathname: '/photo', params: { id: photo.id } }} asChild>
      <Pressable accessibilityRole="link" accessibilityLabel={[`Photo from ${name}${photo.caption ? `: ${photo.caption}` : ''}`, left].filter(Boolean).join(', ')}>
        <PrintPaper tilt={index % 2 === 0 ? -1.5 : 1.3}>
          <Image source={photo.source} style={styles.picture} contentFit="cover" />
          <PrintText strong lines={1}>
            {name}
          </PrintText>
          <PrintText lines={2}>{photo.caption ?? left}</PrintText>
        </PrintPaper>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  paper: { backgroundColor: '#FFFFFF', padding: 7, paddingBottom: Spacing.two },
  picture: { width: '100%', aspectRatio: 1, marginBottom: Spacing.one, backgroundColor: '#D8DDE1' },
  text: { color: '#1B2024' },
  gap: { paddingTop: Spacing.one },
});
