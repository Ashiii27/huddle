import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { Fonts } from '@/constants/theme';
import { useSurface, useTheme } from '@/hooks/use-theme';
import type { Picture } from '@/lib/avatars';

type Face = { name: string; avatar: Picture | null; userId?: string };
type AvatarProps = { person: Face | undefined; size?: number };

/** Background and letter for someone without a picture. Each pair passes AA in light and dark. */
const TONES = [
  ['#E9A5B8', '#3D0A1C'],
  ['#9FBFE8', '#0D2747'],
  ['#A5D19B', '#143512'],
  ['#EBC04E', '#402C00'],
  ['#C7B4EC', '#2B1859'],
  ['#8FD0CB', '#07302D'],
] as const;

/** The same person always gets the same colour, so an initial is still recognisable. */
function toneOf(person: Face | undefined): (typeof TONES)[number] {
  const key = person?.userId ?? person?.name ?? '';
  return TONES[[...key].reduce((sum, letter) => (sum * 31 + letter.codePointAt(0)!) % 9973, 7) % TONES.length];
}

/** Someone's picture, or their initial. Their name is always written next to it, so screen readers skip this. */
export function Avatar({ person, size = 40 }: AvatarProps) {
  const round = { width: size, height: size, borderRadius: size / 2 };
  const [background, letter] = toneOf(person);
  return (
    <View style={[styles.initial, round, { backgroundColor: background }]} aria-hidden>
      <Text allowFontScaling={false} style={{ fontFamily: Fonts.bold, fontSize: size * 0.46, lineHeight: size * 0.7, color: letter }}>
        {[...(person?.name ?? '?')][0].toUpperCase()}
      </Text>
      {/* On top of the initial, which is still there if the picture is slow or never arrives. */}
      {person?.avatar ? <Image source={person.avatar} style={[styles.picture, round]} contentFit="cover" accessible={false} /> : null}
    </View>
  );
}

/** A few faces in a row, overlapping. Whoever uses it says their names in a label. */
export function Faces({ people, size = 26 }: { people: Face[]; size?: number }) {
  const theme = useTheme();
  const surface = useSurface();
  return (
    <View style={styles.faces} aria-hidden>
      {people.map((person, index) => (
        <View
          key={person.userId ?? index}
          style={people.length > 1 && [styles.ring, { backgroundColor: theme[surface], borderRadius: size }, index > 0 && { marginLeft: -size * 0.32 }]}>
          <Avatar person={person} size={size} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  initial: { alignItems: 'center', justifyContent: 'center' },
  picture: { position: 'absolute', top: 0, left: 0 },
  faces: { flexDirection: 'row' },
  ring: { padding: 2 },
});
