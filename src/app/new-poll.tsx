import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Choice, ErrorText, TextField } from '@/components/form';
import { Card, Screen, Tear } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { successHaptic } from '@/lib/haptics';
import { createPoll, MAX_CHOICE_LENGTH, MAX_CHOICES, MAX_QUESTION_LENGTH } from '@/lib/polls';
import { useSession } from '@/lib/session';

const DAYS = [1, 3, 7];

/** Ask the group something: a question and a few choices. */
export default function NewPollScreen() {
  const { group } = useSession();
  const [question, setQuestion] = useState('');
  const [choices, setChoices] = useState(['', '']);
  const [days, setDays] = useState(DAYS[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const typed = choices.map((choice) => choice.trim()).filter((choice) => choice !== '');
  const repeated = new Set(typed.map((choice) => choice.toLowerCase())).size < typed.length;
  const missing = [question.trim() === '' ? 'a question' : null, typed.length < 2 ? 'two choices' : null].filter(Boolean).join(' and ');

  /** Keeps one empty box at the end, so there's always room for the next choice. */
  function change(index: number, text: string) {
    const next = choices.map((choice, position) => (position === index ? text : choice));
    if (next[next.length - 1] !== '' && next.length < MAX_CHOICES) next.push('');
    setChoices(next);
  }

  async function save() {
    if (!group) return;
    setBusy(true);
    setError(null);
    try {
      await createPoll({ groupId: group.id, question: question.trim(), choices: typed, days });
    } catch (saveError) {
      setError((saveError as { message?: string }).message ?? 'Could not save the poll.');
      setBusy(false);
      return;
    }
    successHaptic();
    if (router.canGoBack()) router.back();
    else router.replace('/hangout');
  }

  return (
    <Screen title="Ask the group">
      <Card paper="yellow">
        <TextField label="Question" value={question} onChangeText={setQuestion} placeholder="What are we eating?" maxLength={MAX_QUESTION_LENGTH} autoFocus />
        {choices.map((choice, index) => (
          <TextField
            key={index}
            label={`Choice ${index + 1}`}
            value={choice}
            onChangeText={(text) => change(index, text)}
            placeholder={['Pizza', 'Dosa'][index] ?? 'Another choice'}
            maxLength={MAX_CHOICE_LENGTH}
          />
        ))}
        <Tear />
        <ThemedText type="heading" accessibilityRole="header">
          Open for
        </ThemedText>
        <View style={styles.wrap}>
          {DAYS.map((count) => (
            <Choice key={count} plain role="radio" label={count === 1 ? '1 day' : `${count} days`} selected={days === count} onPress={() => setDays(count)} />
          ))}
        </View>
        <ErrorText>{repeated ? 'Two choices are the same.' : error}</ErrorText>
        <Button title="Ask" onPress={save} busy={busy} disabled={missing !== '' || repeated} />
        {missing ? <ThemedText type="small">Still needs {missing}.</ThemedText> : null}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
});
