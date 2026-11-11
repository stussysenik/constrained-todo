# App-level notes (Expo)

The repository contract is [`../../AGENTS.md`](../../AGENTS.md). Read it first;
it wins on structure, state machines, tokens and review rules. This file only
covers Expo specifics.

## Commands

```bash
npx expo install <package>   # always, so versions match SDK 58
npx expo start --web         # web dev server
npx expo start --ios         # simulator
npx expo-doctor              # dependency/config health
npx tsc --noEmit             # typecheck this workspace
```

Prefer `npx expo install` over `npm add` for anything with native code.

## Version-sensitive APIs

Expo, React Native, Reanimated and Gesture Handler ship breaking changes every
release. The versions in this repo are:

- Expo SDK 58 · React Native 0.88 · React 19.3
- Reanimated 4.7 (worklets plugin is added automatically by `babel-preset-expo`
  when `react-native-worklets` is installed — do not add it again)
- Gesture Handler 3.3 (`Gesture.Pan()`, `GestureDetector`)

Before changing a native-facing API, check the installed version's docs instead
of relying on memory:
`https://docs.expo.dev/versions/v58.0.0/`.

## Native folders

`ios/` and `android/` are generated (Continuous Native Generation). Do not create
or edit them. Configure permissions, icons, splash and identifiers in `app.json`.

## Worklets

Gesture callbacks and `useAnimatedStyle` run on the UI thread. Calling a plain
imported function from them throws. This app keeps gesture math inline in the
worklet (importing only numeric constants), and sends semantic events to the
machine with `runOnJS`. Do not call repository functions, domain helpers with
closures, or state setters directly from a worklet.

## Routing

Routes live in `src/app/`. Every file is a screen; `_layout.tsx` defines the
stack. Non-route code stays outside `src/app/`. The root layout owns
`GestureHandlerRootView`, `SafeAreaProvider`, `AppProvider` and the theme.

## This workspace owns

- platform adapters in `src/lib/` (repository factory, preferences, haptics,
  share);
- composition in `src/components/` and `src/app/`;
- nothing that belongs in a package: rules go to `@do/domain`, phases to
  `@do/state`, storage to `@do/data`, visuals to `@do/design`.
