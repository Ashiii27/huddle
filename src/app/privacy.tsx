import { Card, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';

/** Public privacy policy. Linked from Google's sign-in consent screen. */
export default function PrivacyScreen() {
  return (
    <Screen title="Privacy" subtitle="Huddle is a private app for small friend groups.">
      <Section
        title="What we collect"
        text={`Your email address, the name you choose, and, if you sign in with Google, your Google account's name and email. Your UPI ID, if you add one, so people in your groups can pay you. Inside a group: the groups you create or join and what you add to them (plans, expenses, payments, comments, photos, receipts, your current status and similar). A profile picture, if you add one. A status is deleted when you replace it, and hidden from everyone once it ends. A photo is deleted after a day, unless whoever shared it keeps it or it was added to a plan. Where a photo was taken is removed before it's uploaded.`}
      />
      <Section
        title="Who can see it"
        text={`Only members of the groups you belong to. The database enforces this on every request. There is no public profile, no feed and no search. Nothing is sold or shared with advertisers.`}
      />
      <Section
        title="Where it's stored"
        text={`In a Supabase project (Postgres) in Mumbai, India. Sign-in emails are sent by Supabase. The app is open source: github.com/Ashiii27/huddle.`}
      />
      <Section
        title="Google sign-in"
        text={`We only ask Google for your name, email and profile picture, and only to sign you in. We don't access your Gmail, contacts, Drive or any other Google data.`}
      />
      <Section
        title="Leaving and deleting"
        text={`You can leave a group at any time and your access ends immediately. To delete your account and data, open an issue on the GitHub repository or contact the group owner, and it will be removed.`}
      />
    </Screen>
  );
}

function Section({ title, text }: { title: string; text: string }) {
  return (
    <Card title={title}>
      <ThemedText type="small" themeColor="textSecondary">
        {text}
      </ThemedText>
    </Card>
  );
}
