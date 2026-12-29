import { GroupButton } from '@/components/group-identity';
import { PhotosCard } from '@/components/photos-card';
import { Polls } from '@/components/polls';
import { Screen } from '@/components/screen';
import { SpacesCard } from '@/components/spaces-card';
import { WhosAround } from '@/components/whos-around';
import { useSession } from '@/lib/session';

/** The group's own place: everyone's faces first, then today's photos, questions and spaces. */
export default function HangoutScreen() {
  const { group } = useSession();
  if (!group) return null;

  return (
    <Screen title="Hangout" subtitle={group.name} action={<GroupButton group={group} />}>
      <WhosAround withMoods />
      <PhotosCard />
      <Polls />
      <SpacesCard />
    </Screen>
  );
}
