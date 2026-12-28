# Fonts

| File | What it's for | Made by | Licence |
| --- | --- | --- | --- |
| `Shrikhand.ttf` | Names and headings | Jonny Pinhorn | [SIL Open Font License](Shrikhand-OFL.txt) |
| `Mukta-*.ttf` | All other text, and every rupee | Girish Dalvi, Ek Type | [SIL Open Font License](Mukta-OFL.txt) |
| `Icons.ttf`, `IconsFilled.ttf` | Icons, drawn by [`Icon`](../../src/components/icon.tsx) | Google, Material Symbols | [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0) |

All six are trimmed copies, so the app downloads about 300 KB instead of several megabytes. The text fonts keep Latin
letters, figures, ₹ and punctuation. Hindi and other scripts use the phone's own font.

## Adding an icon

1. Find its name on [Google Fonts](https://fonts.google.com/icons).
2. Look up its number in `node_modules/expo-symbols/build/android/symbols.json`, and add both to
   [`icons.ts`](../../src/constants/icons.ts).
3. Make both icon fonts again with every number in `icons.ts`, using
   [fontTools](https://fonttools.readthedocs.io/en/latest/subset/). The originals come with `expo-symbols`:

```bash
from=node_modules/@expo-google-fonts/material-symbols
codes=$(grep -o "\\\\u[0-9a-f]*" src/constants/icons.ts | sed 's/.u/U+/' | paste -sd,)
pyftsubset $from/500Medium/MaterialSymbols_500Medium.ttf --unicodes=$codes --output-file=assets/fonts/Icons.ttf
pyftsubset $from/500Medium_Filled/MaterialSymbols_500Medium_Filled.ttf --unicodes=$codes --output-file=assets/fonts/IconsFilled.ttf
```
