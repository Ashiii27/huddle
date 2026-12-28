import { StyleSheet, View } from 'react-native';

import { Button, ErrorText } from '@/components/form';
import { Spacing } from '@/constants/theme';
import { useAction } from '@/hooks/use-action';
import { AVATAR_SIDE, removeAvatar, saveAvatar } from '@/lib/avatars';
import type { Person } from '@/lib/people';
import { pickPhoto, shrinkPhoto } from '@/lib/photo-files';

/** Choose, change or remove your own picture. Choosing one saves it straight away. */
export function ProfilePicture({ person, onChanged }: { person: Person; onChanged: () => void }) {
  const { run, busy, error } = useAction(onChanged);

  function choose() {
    run(async () => {
      const uri = await pickPhoto();
      if (uri) await saveAvatar(person.userId, await shrinkPhoto(uri, AVATAR_SIDE));
    });
  }

  return (
    <View style={styles.stack}>
      <Button title={person.avatar ? 'Change picture' : 'Add a picture'} variant="secondary" onPress={choose} busy={busy} />
      {person.avatar ? <Button title="Remove picture" variant="secondary" onPress={() => run(() => removeAvatar(person.userId))} disabled={busy} /> : null}
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: Spacing.two },
});
