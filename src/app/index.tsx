import { Card, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { isSupabaseConfigured } from '@/lib/supabase';

/** Home is "what needs me now": pending votes, what I owe, the next plan, friends' moods. */
export default function HomeScreen() {
  return (
    <Screen title="Huddle" subtitle="Your friend group's home base.">
      {!isSupabaseConfigured && (
        <Card title="Backend not connected">
          <ThemedText type="small" themeColor="textSecondary">
            Copy .env.example to .env and add your Supabase URL and anon key.
          </ThemedText>
        </Card>
      )}
      <Card title="Needs you">
        <ThemedText type="small" themeColor="textSecondary">Pending votes and money you owe will show here.</ThemedText>
      </Card>
      <Card title="Next plan">
        <ThemedText type="small" themeColor="textSecondary">Nothing planned yet.</ThemedText>
      </Card>
      <Card title="Friends' moods">
        <ThemedText type="small" themeColor="textSecondary">Coming in Phase 2.</ThemedText>
      </Card>
    </Screen>
  );
}
