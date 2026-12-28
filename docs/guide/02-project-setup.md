# 2. Project setup

## The shape of the project

```
src/app/          one file per screen (Expo Router reads this folder)
src/components/   pieces of screen used in more than one place
src/hooks/        reusable state and data loading
src/lib/          everything that isn't a screen: queries, rules, helpers
src/constants/    colours and spacing
supabase/         database migrations and their tests
docs/             what you're reading
.github/          automation that runs on GitHub
```

The most important line in it is between `src/app` and `src/lib`. **Screens decide how things look. `lib`
decides what's true.** "What do I owe?" belongs in `lib`, where it can be tested without a phone. "Show it
in red" belongs in a screen.

## The config files

- **`package.json`** lists the libraries and the commands. `npm run lint`, `npm run typecheck` and `npm test`
  are the three you'll use all day.
- **`app.json`** describes the app itself: its name, icon and Android package. Two settings matter later.
  `scheme: "huddle"` lets links like `huddle://plan` open the app. `baseUrl: "/huddle"` tells the web version
  it lives in a sub-folder of the domain, which [caused a bug](04-sign-in.md#the-404-bug).
- **`tsconfig.json`** turns on strict type checking and the `@/` shortcut:

<!-- from: tsconfig.json -->
```json
    "strict": true,
```

  `strict` makes TypeScript complain when something might be `null`. That's annoying for a day and then saves
  you every week. The `@/` path means `@/lib/money` instead of `../../lib/money`.
- **`eslint.config.js`** uses Expo's rules to catch mistakes types can't, such as calling a hook inside an
  `if`.
- **`eas.json`** describes cloud builds. `preview` makes an APK you can install straight away. `production`
  makes a bundle for the Play Store, which we don't use yet.
- **`.env`** (never committed) holds the Supabase address and public key on your machine.

## Public and secret keys

Anything named `EXPO_PUBLIC_*` is **copied into the app**, where anyone can read it. That's fine for the
Supabase URL and the "anon" key, because that key alone can't read a single row
([chapter 3](03-database.md)). It would be a disaster for the service role key, which skips every rule. So
that one never appears in this project's app code.

## Connecting to Supabase

[`src/lib/supabase.ts`](../../src/lib/supabase.ts) creates the one client the whole app uses:

<!-- from: src/lib/supabase.ts -->
```ts
export const isSupabaseConfigured = supabaseUrl !== '' && supabaseAnonKey !== '';
```

If the keys are missing, the sign-in screen explains what to do instead of crashing.

<!-- from: src/lib/supabase.ts -->
```ts
const secureStorage = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
};
```

You stay signed in because tokens are saved on the device. On Android they go in the **Keystore**, which
encrypts them, not in a plain file. `secureStorage` is an *adapter*: Supabase wants something with `getItem`,
`setItem` and `removeItem`, and Expo's library uses other names, so these three lines translate.

## Exercise

Set `strict` to `false` in `tsconfig.json`, run `npm run typecheck`, and set it back. Then delete a `?` from
`group?.id` in any screen and run it again. Read the error slowly: it's telling you about a crash that hasn't
happened yet.
