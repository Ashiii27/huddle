import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { gridRows, type Photo } from '@/lib/photos';

/** Photos edge to edge, three to a row, the newest ones larger if they don't fill a row. Tap one to open it. */
export function PhotoGrid({ photos, nameOf }: { photos: Photo[]; nameOf: (userId: string) => string }) {
  const theme = useTheme();
  return (
    <View style={styles.grid}>
      {gridRows(photos).map((row) => (
        <View key={row[0].id} style={styles.row}>
          {row.map((photo) => (
            // Link drops its child's style function, so the size has to sit outside it.
            <View key={photo.id} style={styles.cell}>
              <Link href={{ pathname: '/photo', params: { id: photo.id } }} asChild>
                <Pressable
                  accessibilityRole="link"
                  accessibilityLabel={`Photo from ${nameOf(photo.author)}${photo.caption ? `: ${photo.caption}` : ''}`}>
                  <Image source={photo.source} style={[styles.image, row.length === 1 && styles.alone, { backgroundColor: theme.deskDeep }]} contentFit="cover" />
                </Pressable>
              </Link>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: Spacing.one },
  row: { flexDirection: 'row', gap: Spacing.one },
  cell: { flex: 1 },
  image: { width: '100%', aspectRatio: 1, borderRadius: Radius.paper },
  alone: { aspectRatio: 4 / 3 },
});
