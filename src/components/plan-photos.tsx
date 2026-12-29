import { useCallback } from 'react';

import { AddPhoto } from '@/components/add-photo';
import { ErrorText } from '@/components/form';
import { PhotoGrid } from '@/components/photo-grid';
import { Section } from '@/components/screen';
import { useGroupData } from '@/hooks/use-group-data';
import { loadPlanPhotos } from '@/lib/photos';
import { useSession } from '@/lib/session';

/** Everyone's photos from a plan that has happened. */
export function PlanPhotos({ planId, nameOf }: { planId: string; nameOf: (userId: string) => string }) {
  const { group } = useSession();
  const load = useCallback(() => loadPlanPhotos(planId), [planId]);
  const { data: photos, error, reload } = useGroupData(group?.id, load);

  return (
    <Section title="Photos from it">
      <ErrorText>{error}</ErrorText>
      <PhotoGrid photos={photos ?? []} nameOf={nameOf} />
      <AddPhoto planId={planId} onShared={reload} />
    </Section>
  );
}
