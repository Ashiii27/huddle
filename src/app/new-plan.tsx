import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Choice, ErrorText, TextField } from '@/components/form';
import { Card, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { successHaptic } from '@/lib/haptics';
import { formatDay, formatTime, formatWhen, nextDays, slotsOn } from '@/lib/plan-times';
import { createPlan } from '@/lib/plans';
import { useSession } from '@/lib/session';

const DAYS_AHEAD = 14;
/** The same limits the database enforces. */
const MAX_TIMES = 10;
const MAX_PLACES = 10;
const DEADLINE_DAYS = [1, 2, 3];
const DAY_MS = 24 * 60 * 60 * 1000;

/** Make a plan: what, a few times, maybe some places, and when voting closes. */
export default function NewPlanScreen() {
  const { group } = useSession();
  const [now] = useState(() => new Date());
  const days = nextDays(now, DAYS_AHEAD).filter((day) => slotsOn(day, now).length > 0);

  const [title, setTitle] = useState('');
  const [day, setDay] = useState(days[0]);
  /** Chosen times as milliseconds, so they compare by value. */
  const [times, setTimes] = useState<number[]>([]);
  const [places, setPlaces] = useState<string[]>([]);
  const [placeDraft, setPlaceDraft] = useState('');
  const [deadlineDays, setDeadlineDays] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sorted = [...times].sort((a, b) => a - b);
  // Voting has to close before the first time, so only offer deadlines that do.
  const deadlines = DEADLINE_DAYS.filter((count) => sorted.length > 0 && now.getTime() + count * DAY_MS < sorted[0]);
  const deadline = deadlineDays !== null && deadlines.includes(deadlineDays) ? deadlineDays : null;

  const typedPlace = placeDraft.trim();
  const isNewPlace = typedPlace !== '' && !places.some((place) => place.toLowerCase() === typedPlace.toLowerCase());
  const allPlaces = isNewPlace ? [...places, typedPlace] : places;

  function toggleTime(time: number) {
    setTimes((current) => (current.includes(time) ? current.filter((other) => other !== time) : [...current, time]));
  }

  function addPlace() {
    setPlaces(allPlaces);
    setPlaceDraft('');
  }

  async function save() {
    if (!group) return;
    setBusy(true);
    setError(null);
    try {
      const id = await createPlan({
        groupId: group.id,
        title: title.trim(),
        times: sorted.map((time) => new Date(time)),
        places: allPlaces,
        votesCloseAt: deadline === null ? null : new Date(now.getTime() + deadline * DAY_MS),
      });
      successHaptic();
      router.replace({ pathname: '/plan', params: { id } });
    } catch (saveError) {
      setError((saveError as { message?: string }).message ?? 'Could not save the plan.');
      setBusy(false);
    }
  }

  return (
    <Screen title="What's the plan?">
      <Card title="Plan">
        <TextField label="What" value={title} onChangeText={setTitle} placeholder="Dinner at Toit" maxLength={80} />
      </Card>

      <Card title="When could it be?">
        <ThemedText type="small" themeColor="textSecondary">
          Pick a day, then every time that could work. Offer a few.
        </ThemedText>
        <View style={styles.wrap}>
          {days.map((option) => (
            <Choice
              key={option.getTime()}
              role="radio"
              label={formatDay(option)}
              selected={day.getTime() === option.getTime()}
              onPress={() => setDay(option)}
            />
          ))}
        </View>
        <ThemedText type="smallBold">Times on {formatDay(day)}</ThemedText>
        <View style={styles.wrap}>
          {slotsOn(day, now).map((slot) => (
            <Choice
              key={slot.getTime()}
              role="checkbox"
              label={formatTime(slot)}
              selected={times.includes(slot.getTime())}
              onPress={() => toggleTime(slot.getTime())}
            />
          ))}
        </View>
        {sorted.length > 0 ? (
          <>
            <ThemedText type="smallBold">Offering (tap to remove)</ThemedText>
            <View style={styles.wrap}>
              {sorted.map((time) => (
                <Choice key={time} role="checkbox" label={formatWhen(new Date(time))} selected onPress={() => toggleTime(time)} />
              ))}
            </View>
          </>
        ) : null}
        <ErrorText>{sorted.length > MAX_TIMES ? `Offer at most ${MAX_TIMES} times.` : null}</ErrorText>
      </Card>

      <Card title="Where? (optional)">
        {places.length > 0 ? (
          <View style={styles.wrap}>
            {places.map((place) => (
              <Choice
                key={place}
                role="checkbox"
                label={place}
                selected
                onPress={() => setPlaces((current) => current.filter((other) => other !== place))}
              />
            ))}
          </View>
        ) : null}
        <TextField
          label="Place"
          value={placeDraft}
          onChangeText={setPlaceDraft}
          placeholder="Toit, Indiranagar"
          maxLength={80}
          returnKeyType="done"
          onSubmitEditing={addPlace}
        />
        <Button
          title="Add another place"
          variant="secondary"
          onPress={addPlace}
          disabled={!isNewPlace || allPlaces.length >= MAX_PLACES}
        />
      </Card>

      {deadlines.length > 0 ? (
        <Card title="When does voting close?">
          <View style={styles.wrap}>
            <Choice role="radio" label="When I confirm" selected={deadline === null} onPress={() => setDeadlineDays(null)} />
            {deadlines.map((count) => (
              <Choice
                key={count}
                role="radio"
                label={count === 1 ? 'In 1 day' : `In ${count} days`}
                selected={deadline === count}
                onPress={() => setDeadlineDays(count)}
              />
            ))}
          </View>
        </Card>
      ) : null}

      <ErrorText>{error}</ErrorText>
      <Button
        title="Ask the group"
        onPress={save}
        busy={busy}
        disabled={title.trim() === '' || sorted.length === 0 || sorted.length > MAX_TIMES}
        color={group?.color}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
});
