import { Image } from 'expo-image';
import { useState } from 'react';

import { Spacing } from '@/constants/theme';
import type { Picture } from '@/lib/avatars';

/** A picture as wide as its card and as tall as it needs to be, so nothing is cut off. */
export function WholePicture({ source, label }: { source: Picture | null; label: string }) {
  // Square until it loads and says what shape it is.
  const [shape, setShape] = useState(1);
  return (
    <Image
      source={source}
      style={{ width: '100%', aspectRatio: shape, borderRadius: Spacing.two }}
      contentFit="contain"
      accessibilityLabel={label}
      onLoad={({ source: loaded }) => loaded.height > 0 && setShape(loaded.width / loaded.height)}
    />
  );
}
