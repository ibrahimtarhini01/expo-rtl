# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- **On-device translation (experimental)** via a new `expo-rtl/expo-ai` entry
  point. `createExpoAITranslationLoader()` returns a `loadTranslations` function
  that translates the app's base translations with the system language model and
  caches the result, and `useExpoAITranslationLocales()` returns the languages
  to offer on this device. On Android, picking one of them downloads the model
  first if it isn't on the phone yet (never on launch; `autoDownload: false`
  turns this off). `useExpoAITranslationStatus()` reports downloading,
  translating, ready, error or unavailable, with progress and retry, and
  `useExpoAITranslationModel()` is there for your own download button.
  `expo-ai` (`>=0.3`) is an optional peer dependency. Checked by hand with
  expo-ai 0.4.0 on Expo SDK 59 on a Galaxy S26 Ultra (Gemini Nano) and on the
  iOS 27 Simulator (Apple's model), not yet on an iPhone. The model download
  and the status hook have only been tested against a mock.
- Jest test suite covering style flipping, i18n helpers and component
  behavior, including the TextInput `writingDirection` and Uniwind
  `className`-stripping rules.
- GitHub Actions CI: build, typecheck, tests and package check on pushes to
  `main` and on pull requests.
- `RTLComponent<Props>` type export: the return type of `createRTLComponent`.
  Exporting it also lets apps that emit declaration files use
  `createRTLComponent` on React Native 0.87+ without error TS2742.

### Fixed

- Layout was mirrored twice, so Arabic showed left to right and English right to
  left, when React Native itself was in RTL mode (`I18nManager.isRTL`). Expo SDK
  58+ turns that on by default on phones set to an RTL language. expo-rtl now
  lets React Native mirror the layout there, and sets the `direction` style on
  components whose direction differs. Nothing changes when React Native lays
  out LTR. `resolveStyle()` does the same; `flipStyle()` still always flips.
  Checked on an iOS simulator and a Galaxy S26 Ultra (React Native 0.89).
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
  and Android. No runtime behavior changes.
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

[1.1.0]: https://github.com/ibrahimtarhini01/expo-rtl/compare/v1.0.1...v1.1.0
[1.0.1]: https://github.com/ibrahimtarhini01/expo-rtl/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/ibrahimtarhini01/expo-rtl/releases/tag/v1.0.0
