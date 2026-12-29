import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button, Choice, ErrorText, IconButton, TextField } from '@/components/form';
import { Card, Rule, Screen, Tear } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { MinTap, PaperPadding, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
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

  const missing = [title.trim() === '' ? 'what it is' : null, sorted.length === 0 ? 'at least one time' : null].filter(Boolean).join(' and ');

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
      <Card>
        <TextField label="What" value={title} onChangeText={setTitle} placeholder="Dinner at Toit" maxLength={80} />
        <Tear />
        <View>
          <ThemedText type="heading" accessibilityRole="header">
            When could it be?
          </ThemedText>
          <ThemedText type="small">Pick a day, then every time that could work. Offer a few.</ThemedText>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          accessibilityRole="radiogroup"
          style={styles.days}
          contentContainerStyle={styles.daysInside}>
          {days.map((option) => (
            <DayTile
              key={option.getTime()}
              day={option}
              selected={day.getTime() === option.getTime()}
              offered={times.filter((time) => new Date(time).toDateString() === option.toDateString()).length}
              onPress={() => setDay(option)}
            />
          ))}
        </ScrollView>
        <ThemedText type="smallBold">Times on {formatDay(day)}</ThemedText>
        <View style={styles.wrap}>
          {slotsOn(day, now).map((slot) => (
            <Choice key={slot.getTime()} plain role="checkbox" label={formatTime(slot)} selected={times.includes(slot.getTime())} onPress={() => toggleTime(slot.getTime())} />
          ))}
        </View>
        {sorted.length > 0 ? (
          <View style={styles.list}>
            <ThemedText type="smallBold">You&apos;re offering</ThemedText>
            {sorted.map((time) => (
              <Offered key={time} label={formatWhen(new Date(time))} onRemove={() => toggleTime(time)} />
            ))}
          </View>
        ) : null}
        <ErrorText>{sorted.length > MAX_TIMES ? `Offer at most ${MAX_TIMES} times.` : null}</ErrorText>
        <Tear />
        <View>
          <ThemedText type="heading" accessibilityRole="header">
            Where?
          </ThemedText>
          <ThemedText type="small">Optional. Offer a few and let everyone pick.</ThemedText>
        </View>
        {places.length > 0 ? (
          <View>
            {places.map((place) => (
              <Offered key={place} label={place} onRemove={() => setPlaces((current) => current.filter((other) => other !== place))} />
            ))}
          </View>
        ) : null}
        {places.length < MAX_PLACES ? (
          <TextField
            label={places.length > 0 ? 'Another place' : 'Place'}
            value={placeDraft}
            onChangeText={setPlaceDraft}
            placeholder="Toit, Indiranagar"
            maxLength={80}
            returnKeyType="done"
            onSubmitEditing={addPlace}
          />
        ) : null}
        {isNewPlace && allPlaces.length < MAX_PLACES ? <Button title="Add another place" icon="add" variant="secondary" onPress={addPlace} /> : null}
        {deadlines.length > 0 ? (
          <>
            <Tear />
            <ThemedText type="heading" accessibilityRole="header">
              When does voting close?
            </ThemedText>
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
          </>
        ) : null}
        <Tear />
        <ErrorText>{error}</ErrorText>
        <Button title="Ask the group" onPress={save} busy={busy} disabled={missing !== '' || sorted.length > MAX_TIMES} />
        {missing ? <ThemedText type="small">Still needs {missing}.</ThemedText> : null}
      </Card>
    </Screen>
  );
}

type DayTileProps = { day: Date; selected: boolean; offered: number; onPress: () => void };

/** One day to pick, like a square on a wall calendar. It counts the times you've already offered on it. */
function DayTile({ day, selected, offered, onPress }: DayTileProps) {
  const theme = useTheme();
  const writing = selected ? 'onSpot' : 'text';
  const picked = offered === 0 ? '' : `, ${offered} ${offered === 1 ? 'time' : 'times'} offered`;
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={`${formatDay(day)}${picked}`}
      aria-checked={selected}
      onPress={onPress}
      style={({ pressed }) => [
        styles.day,
        selected ? { backgroundColor: theme.spot, borderColor: theme.spot } : { borderColor: theme.box },
        pressed && styles.pressed,
      ]}>
      <ThemedText type="small" themeColor={writing}>
        {day.toLocaleDateString('en-IN', { weekday: 'short' })}
      </ThemedText>
      <ThemedText type="heading" themeColor={writing}>
        {day.getDate()}
      </ThemedText>
      <View style={styles.marks}>
        {Array.from({ length: offered }, (_, index) => (
          <View key={index} style={[styles.mark, { backgroundColor: theme[writing] }]} />
        ))}
      </View>
    </Pressable>
  );
}

/** Something already on the list, with a way to take it off. */
function Offered({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <View>
      <View style={styles.offered}>
        <ThemedText type="strong" style={styles.grow}>
          {label}
        </ThemedText>
        <IconButton icon="close" label={`Remove ${label}`} onPress={onRemove} />
      </View>
      <Rule />
    </View>
  );
}

const styles = StyleSheet.create({
  // Runs off both edges of the paper, so it's clear there are more days.
  days: { marginHorizontal: -PaperPadding },
  daysInside: { paddingHorizontal: PaperPadding, gap: 6 },
  day: { width: 50, minHeight: 68, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: Radius.control, paddingVertical: Spacing.one },
  marks: { flexDirection: 'row', gap: 3, height: 5 },
  mark: { width: 5, height: 5, borderRadius: 3 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  list: { paddingTop: Spacing.two },
  // The cross lines up with the edge of everything else, not its tap area.
  offered: { flexDirection: 'row', alignItems: 'center', minHeight: MinTap, marginRight: -Spacing.two - Spacing.half },
  grow: { flex: 1 },
  pressed: { opacity: 0.6 },
});
