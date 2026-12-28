import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/form';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useSession } from '@/lib/session';

/** Always in view during the demo, so nobody mistakes it for the real thing. */
export function DemoBar() {
  const { signOut } = useSession();
  const theme = useTheme();
  return (
    <SafeAreaView edges={['bottom']} style={{ backgroundColor: theme.backgroundElement }}>
      <View style={styles.bar}>
        <ThemedText type="small" style={styles.grow}>
          This is a demo with made-up friends. Nothing is saved.
        </ThemedText>
        <Button title="Leave demo" variant="secondary" onPress={signOut} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
  grow: { flex: 1 },
});
