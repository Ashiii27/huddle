import { useCallback, useState } from 'react';

import { Button, ErrorText } from '@/components/form';
import { Loading } from '@/components/loading';
import { PhotoGrid } from '@/components/photo-grid';
import { Card, Screen, Section } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { useGroupData } from '@/hooks/use-group-data';
import { byMonth, loadKeptPhotos, WALL_PAGE } from '@/lib/photos';
import { useSession } from '@/lib/session';

/** The Memory Wall: photos people chose to keep, and ones from past plans, by month. */
export default function MemoriesScreen() {
  const { session, group } = useSession();
  const [limit, setLimit] = useState(WALL_PAGE);
  const load = useCallback((groupId: string) => loadKeptPhotos(groupId, limit), [limit]);
  const { data, error, reload } = useGroupData(group?.id, load);

  const me = session?.user.id;
  const names = new Map(data?.people.map((person) => [person.userId, person.name]));
  const nameOf = (userId: string) => (userId === me ? 'You' : (names.get(userId) ?? 'Someone'));

  return (
    <Screen title="Memory Wall" subtitle={group?.name}>
      <ErrorText>{error}</ErrorText>
      {error ? <Button title="Try again" icon="refresh" variant="secondary" onPress={reload} /> : null}
      {!data && !error ? <Loading /> : null}
      {data && data.photos.length === 0 ? (
        <Card>
          <ThemedText type="headline" accessibilityRole="header">
            Nothing on it yet
          </ThemedText>
          <ThemedText>Open a photo you shared and tap “Keep on the Memory Wall”, or add photos to a plan after it happens.</ThemedText>
        </Card>
      ) : null}
      {byMonth(data?.photos ?? []).map(({ month, photos }) => (
        <Section key={month} title={month}>
          <PhotoGrid photos={photos} nameOf={nameOf} />
        </Section>
      ))}
      {data && data.photos.length === limit ? <Button title="Show older" variant="secondary" onPress={() => setLimit(limit + WALL_PAGE)} /> : null}
    </Screen>
  );
}
