import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { MinTap, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useSession } from '@/lib/session';

/** Always in view during the demo, so nobody mistakes it for the real thing. One line, so it stays out of the way. */
export function DemoBar() {
  const { signOut } = useSession();
  const theme = useTheme();
  return (
    <SafeAreaView edges={['bottom']} style={{ backgroundColor: theme.desk }}>
      <View style={styles.bar}>
        <ThemedText type="small" style={styles.words}>
          Demo with made-up friends
        </ThemedText>
        <Pressable accessibilityRole="button" accessibilityLabel="Leave demo" onPress={signOut} style={({ pressed }) => [styles.leave, pressed && styles.pressed]}>
          <ThemedText type="smallBold" style={styles.underlined}>
            Leave demo
          </ThemedText>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.three, paddingHorizontal: Spacing.three },
  words: { flexShrink: 1 },
  leave: { minHeight: MinTap, justifyContent: 'center' },
  underlined: { textDecorationLine: 'underline' },
  pressed: { opacity: 0.6 },
});
