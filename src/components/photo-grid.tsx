import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import type { Photo } from '@/lib/photos';

/** Square photos, three to a row. Tap one to open it. */
export function PhotoGrid({ photos, nameOf }: { photos: Photo[]; nameOf: (userId: string) => string }) {
  return (
    <View style={styles.grid}>
      {photos.map((photo) => (
        // Link drops its child's style function, so the size has to sit outside it.
        <View key={photo.id} style={styles.cell}>
          <Link href={{ pathname: '/photo', params: { id: photo.id } }} asChild>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={`Photo from ${nameOf(photo.author)}${photo.caption ? `: ${photo.caption}` : ''}`}>
              <Image source={photo.source} style={styles.image} contentFit="cover" />
            </Pressable>
          </Link>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.one },
  cell: { width: '32%' },
  image: { width: '100%', aspectRatio: 1, borderRadius: Spacing.one },
});
