# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.0.0] - 2027-01-01

### Added

- `expo-rtl/metro`: `withExpoRTL()` makes the components an app imports from
  `react-native` flip, so existing imports don't have to change. Works with
  NativeWind v4 and Uniwind, and on web (not with Uniwind there).
  `expo-rtl/metro-types` adds `dir`, `noFlip` and `flip` to React Native's
  component types.

### Changed

- **Breaking:** components rendered outside `RTLProvider` follow the phone's direction and
  warn once in development, instead of throwing. `useDirection()`, `useRTL()`
  and `useIsRTL()` still throw.

### Fixed

- `FlatList` no longer crashes on web with "columnWrapperStyle not supported
  for single column lists".
- On Android phones set to an RTL language, rounded corners and one-sided borders
  move to the other side when the language is switched live. React Native keeps
  drawing them on the old side.

## [1.1.2] - 2026-12-22

### Added

- `appliesStyle: false` option for `createRTLComponent`, for components that
  ignore their `style` prop.

### Fixed

- Layouts are no longer flipped twice when React Native itself is in RTL mode
  (`I18nManager.isRTL`), the default on phones set to Arabic or another RTL
  language. expo-rtl now lets React Native mirror the layout there, and sets the
  `direction` style on components whose direction differs. You no longer need
  `supportsRTL: false`, and the development warning that asked for it is gone.
  Apps that keep the setting, and phones set to an LTR language, are unaffected.
  `resolveStyle()` does the same; `flipStyle()` still always flips.

## [1.1.1] - 2026-12-21

### Added

- Jest test suite covering style flipping, i18n helpers and component
  behavior, including the TextInput `writingDirection` and Uniwind
  `className`-stripping rules.
- GitHub Actions CI: build, typecheck, tests and package check on pushes to
  `main` and on pull requests.
- Releases are published from GitHub Actions through npm trusted publishing, so
  they carry a provenance attestation that links the package to its source.
- `RTLComponent<Props>` type export: the return type of `createRTLComponent`.
  Exporting it also lets apps that emit declaration files use
  `createRTLComponent` on React Native 0.87+ without error TS2742.

### Fixed

- `style={condition && styles.x}` crashed in RTL when the condition was false
  ("Cannot read properties of undefined (reading 'flexDirection')").
- `Pressable` with a function style (`style={({ pressed }) => …}`) crashed in RTL
  and lost its style in LTR. The function now runs as usual and its result is
  flipped.
- On a phone set to Arabic or another RTL language, layouts were flipped twice:
  Arabic showed left-to-right and English right-to-left. React Native mirrors the
  app by itself there. The README now has the setting that turns this off
  (`supportsRTL: false` on the expo-localization plugin, then a rebuild), and
  expo-rtl warns in development when it is missing.
- `<DirectionProvider dir="auto">` follows the device language through
  expo-localization. It read `I18nManager.isRTL`, which is always false once
  React Native's own RTL is off.
- `FlatList` with `numColumns` kept its columns left-to-right in RTL.
- `flip` on `Image` and `ImageBackground` replaced the image's own `transform`.
  Both now apply.
- Horizontal `FlatList` and `SectionList` in RTL put one-sided padding, borders
  and corners (`style` and `contentContainerStyle`) on the wrong side, and a
  horizontal `ScrollView` flipped its content's vertical `alignItems`.
- A horizontal `ScrollView` in RTL whose content is narrower than itself showed
  that content on the left. It is now on the right.
- A horizontal `VirtualizedList` in RTL now starts from the right, like
  `FlatList`.
- `ListHeaderComponentStyle` and `ListFooterComponentStyle` are flipped.
- `borderStartStartRadius` and the other three logical corners,
  `insetInlineStart`/`End`, `marginInlineStart`/`End` and
  `paddingInlineStart`/`End` are flipped. NativeWind's `rounded-s-*`,
  `rounded-e-*`, `start-*` and `end-*` use some of them.
- Sorani Kurdish (`ckb`), Sindhi, Uyghur, Western Punjabi, Syriac and other RTL
  languages were treated as LTR, and Hausa as RTL. A script in the locale now
  decides: `pa-Arab` is RTL and `ur-Latn` is LTR.
- Locales written with an underscore (`ar_EG`) work: they get the right
  direction, plural forms and number formats, and fall back to `ar`.
- With `loadTranslations`, raw keys showed for a moment before `loadingFallback`,
  on the first render and when the locale changed.
- `sideEffects` in `package.json` no longer lets tree-shaking bundlers drop
  `import "expo-rtl/nativewind"`.
- `t()` picked the wrong plural form on Hermes, which has no
  `Intl.PluralRules`: every count except 1 got `_other`, so `_zero`, `_two`,
  `_few` and `_many` were never used (Arabic 5 showed the `_other` text), and
  languages such as French (0) or Japanese (1) got the wrong form too. Without
  `Intl.PluralRules`, the form is now picked by built-in CLDR rules.
- `isLoadingTranslations` could stay `true` forever (and `loadingFallback` stay
  on screen) when the locale was switched to an already loaded one while
  another locale's translations were still loading.
- A horizontal `ScrollView` in RTL opened at the left-hand end, so its first
  items were offscreen to the right. It now opens scrolled to the right-hand
  end, on mount and when the direction changes at runtime, and stops adjusting
  once the user scrolls. LTR, `noFlip` and an explicit `contentOffset` are
  unchanged.
- `react-native-safe-area-context` is optional again. `SafeAreaView` imported it
  at the top of the file, so any app importing `expo-rtl` failed to bundle
  without it, even if it never used `SafeAreaView`. It is now loaded with a
  guarded `require()`. Without it, `SafeAreaView` falls back to React Native's
  own (deprecated) `SafeAreaView`, looked up only when one is first rendered.
- Type declarations work with React Native 0.87+, which exports its "strict"
  TypeScript API by default. Refs of `ScrollView`, `Image` and `Button` are
  typed as the component instance again, and `VirtualizedList` props are no
  longer `any`. Every component now has an explicit type annotation, so the
  generated `.d.ts` names only public types that exist in both the legacy
  (RN 0.72–0.86) and the strict type API.

### Changed

- Development moved to React Native 0.89, React 19.3 and Expo SDK 58 packages.
  Jest uses `@react-native/jest-preset` (react-native no longer ships its own
  preset), and CI runs on Node 22 (RN 0.89's toolchain needs Node ^22.13 or
  ^24.3). Checked by hand in the test app on Expo SDK 58 (RN 0.88) on iOS
  and Android.
- README: the NativeWind install line no longer adds `react-native-css-interop`.
  `nativewind` brings its own; a second copy at another version stops every
  `className` style from applying.

## [1.1.0] - 2026-07-29

### Added

- **Uniwind support** via a new `expo-rtl/uniwind` entry point. Uniwind has no
  global registration API like NativeWind's `cssInterop()`, so this entry
  exports all 22 components pre-wrapped with `withUniwind()`:

  ```tsx
  import { View, Text, ScrollView } from "expo-rtl/uniwind";
  ```

  `className`, `contentContainerClassName`, `columnWrapperClassName`, and
  `imageClassName` (ImageBackground — exclusive to this entry) all resolve to
  styles and are flipped for RTL exactly like inline styles.
- `uniwind` added as an optional peer dependency (`>=1`).

### Fixed

- The Uniwind wrappers strip raw `className`/`*ClassName` props before they
  reach the underlying components. Without this, Uniwind's Metro resolver —
  which rewrites `react-native` imports to its own patched primitives — would
  resolve the same `className` a second time unflipped, causing swapped
  logical properties (e.g. `ms-4`) to apply on both sides at once.

## [1.0.1] - 2026-07

### Changed

- README: demo GIFs, expanded docs, SEO-friendly package metadata.

## [1.0.0] - 2026-07

### Added

- Initial stable release: 22 RTL-aware components, per-component direction
  flipping via React context (no `I18nManager`, no restart), full i18n system
  (translations, pluralization, interpolation, fallback chains, locale
  detection and persistence, async translation loading), NativeWind support
  via `expo-rtl/nativewind`, `react-native-builder-bob` build pipeline.

### Changed

- Performance: memoized style transforms, cached `Intl.PluralRules` instances
  and dot-notation key splits, split i18n context into stable/dynamic parts.

[1.1.2]: https://github.com/ibrahimtarhini01/expo-rtl/compare/v1.1.1...v1.1.2
[1.1.1]: https://github.com/ibrahimtarhini01/expo-rtl/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/ibrahimtarhini01/expo-rtl/compare/v1.0.1...v1.1.0
[1.0.1]: https://github.com/ibrahimtarhini01/expo-rtl/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/ibrahimtarhini01/expo-rtl/releases/tag/v1.0.0
