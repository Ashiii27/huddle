import { useState } from 'react';

import { successHaptic } from '@/lib/haptics';
import { answerPlan, type Plan } from '@/lib/plans';

/** My answer to a plan while I'm ticking options, and saving it. */
export function useAnswer(plan: Plan, me: string, onSaved: () => void) {
  const answered = plan.answered.includes(me);
  const saved = [...plan.times, ...plan.places].filter((option) => option.voters.includes(me)).map((option) => option.id);
  const [draft, setDraft] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const picked = draft ?? saved;
  const noTimes = !plan.times.some((time) => picked.includes(time.id));
  const changed = !answered || picked.length !== saved.length || picked.some((id) => !saved.includes(id));
  const buttonTitle = !changed
    ? 'Answer saved'
    : noTimes
      ? 'None of these times work'
      : answered
        ? 'Update my answer'
        : 'Send my answer';

  const toggle = (id: string) => setDraft(picked.includes(id) ? picked.filter((other) => other !== id) : [...picked, id]);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await answerPlan(plan.id, picked);
      successHaptic();
      onSaved();
    } catch (saveError) {
      setError((saveError as { message?: string }).message ?? 'Could not save your answer.');
    }
    setBusy(false);
  }

  return { picked, toggle, save, busy, error, noTimes, changed, buttonTitle };
}
