# AI.md — expo-rtl

This file describes the expo-rtl library for AI agents working on this codebase.

## What this library does

expo-rtl provides per-component RTL (right-to-left) support for React Native apps. Unlike React Native's built-in `I18nManager.forceRTL()` which requires an app restart and affects the entire app, expo-rtl uses React context to flip layout direction at the component level, instantly, with no restart.

It also includes a built-in i18n system for translations, pluralization, locale-aware number/date formatting, device locale detection, locale persistence, fallback chains, and async translation loading.

## Architecture

```
expo-rtl/src/
├── index.ts                    # Main entry point — exports everything
├── types.ts                    # Direction, DirectionProp type aliases
├── globals.d.ts                # __DEV__ type declaration
├── context/
│   └── DirectionContext.ts     # React context for direction ("ltr"/"rtl")
├── components/
│   ├── createRTLComponent.tsx  # Factory that wraps any RN component with RTL support
│   ├── createRTLAnimatedComponent.tsx # Factory for Animated components (uses Animated.multiply)
│   ├── Image.tsx               # Custom wrapper (has flip prop, not using factory)
│   ├── ImageBackground.tsx     # Custom wrapper (has flip prop + imageStyle flipping)
│   ├── ScrollView.tsx          # Custom wrapper (horizontal RTL scroll positioning)
│   ├── FlatList.tsx            # Custom wrapper (horizontal RTL scroll positioning)
│   ├── SectionList.tsx         # Custom wrapper (contentContainerStyle)
│   ├── DrawerLayoutAndroid.tsx # Custom wrapper (flips drawerPosition left ↔ right)
│   ├── Button.tsx              # Minimal wrapper (no style prop, direction context only)
│   ├── View.tsx                # createRTLComponent(RNView)
│   ├── Text.tsx                # createRTLComponent(RNText, { isTextLike: true })
│   ├── TextInput.tsx           # createRTLComponent(RNTextInput, { isTextInput: true })
│   ├── Pressable.tsx           # createRTLComponent(RNPressable)
│   ├── TouchableOpacity.tsx    # createRTLComponent(RNTouchableOpacity)
│   ├── TouchableHighlight.tsx  # createRTLComponent(RNTouchableHighlight)
│   ├── TouchableWithoutFeedback.tsx  # createRTLComponent(RNTouchableWithoutFeedback)
│   ├── TouchableNativeFeedback.tsx   # createRTLComponent(RNTouchableNativeFeedback)
│   ├── SafeAreaView.tsx        # createRTLComponent (uses react-native-safe-area-context)
│   ├── KeyboardAvoidingView.tsx # createRTLComponent(RNKeyboardAvoidingView)
│   ├── Modal.tsx               # createRTLComponent(RNModal)
│   ├── Switch.tsx              # createRTLComponent(RNSwitch)
│   ├── ActivityIndicator.tsx   # createRTLComponent(RNActivityIndicator)
│   ├── VirtualizedList.tsx     # createRTLComponent with contentContainerStyle
│   └── RefreshControl.tsx      # createRTLComponent(RNRefreshControl)
├── transform/
│   ├── propertyMap.ts          # Static tables: PROPERTY_SWAP, VALUE_FLIP, CROSS_AXIS_FLIP, NEGATE_TRANSFORMS
│   ├── flipStyle.ts            # Transforms a style object for RTL using the maps
│   ├── nativeLayout.ts         # Native RTL (I18nManager.isRTL): sets `direction` instead of flipping
│   └── resolveStyle.ts         # Flatten + flip (no-op for LTR), or nativeLayout in native RTL
├── hooks/
│   ├── useRTL.ts               # Main hook: direction, locale, t(), setLocale, formatNumber, formatDate, status
│   ├── useIsRTL.ts             # Shorthand: useDirection() === "rtl"
│   └── useRTLDirection.ts      # Internal: resolves dir prop + noFlip + inherited direction (shared by all components)
├── utils/
│   └── getEffectiveInverted.ts # Internal: toggles `inverted` for horizontal FlatList/SectionList in RTL
├── i18n/
│   ├── I18nProvider.tsx        # RTLProvider — controlled/uncontrolled locale, persistence, async loading
│   ├── loaderController.ts     # Internal: what a loader may expose to RTLProvider (picked and stale locales)
│   ├── index.ts                # i18n-only entry point (expo-rtl/i18n)
│   ├── types.ts                # Translations, TranslationMap, DotPaths, TranslationKeys types
│   ├── translate.ts            # Key resolution: fallback chain, nested dot-notation, pluralization
│   ├── pluralRules.ts          # Plural categories: Intl.PluralRules, or built-in CLDR rules (Hermes)
│   ├── interpolate.ts          # {{var}} replacement
│   ├── formatting.ts           # Intl.NumberFormat / Intl.DateTimeFormat wrappers
│   ├── localeDirection.ts      # Locale string → "ltr"/"rtl" using RTL_LANGUAGES set
│   ├── detectLocale.ts         # Auto-detect device locale via expo-localization (optional dep)
│   ├── localeStorage.ts        # Persist/restore locale via AsyncStorage (optional dep)
│   └── buildFallbackChain.ts   # Build regional fallback chain: ar-EG → ar → en
├── expo-ai/
│   ├── index.ts                # expo-rtl/expo-ai entry point (opt-in on-device translation)
│   ├── loader.ts               # createExpoAITranslationLoader: a loadTranslations for RTLProvider
│   ├── useExpoAITranslationLocales.ts # Hook: the locales to offer in a language picker
│   ├── status.ts               # Hook: the selected language's status (downloading, translating, ready, …)
│   ├── model.ts                # The one model download path (module-level store) + useExpoAITranslationModel
│   ├── foreground.ts           # Waits out ERR_APP_BACKGROUND, for model requests and the download
│   ├── availability.ts         # Guarded require("expo-ai") + per-locale availability check
│   ├── options.ts              # ExpoAITranslationOptions, isAILocale()
│   ├── languageName.ts         # English language name for the prompt, with or without Intl.DisplayNames
│   ├── strings.ts              # Flatten/rebuild maps, plural entries, placeholder validation, chunking, hashing
│   └── cache.ts                # AsyncStorage cache per locale + hash of the base translations
├── nativewind/
│   ├── interop.ts              # cssInterop() registration for all 22 components
│   └── css-interop.d.ts        # Type declaration for react-native-css-interop
└── uniwind/
    └── index.tsx                # Exports pre-wrapped, Uniwind-enabled versions of all 22 components
```

## Key design decisions

### Direction flows through React context, not I18nManager

`DirectionProvider` sets a `Direction` value in context. Every RTL component reads it via `useDirection()`. This means:
- Different subtrees can have different directions simultaneously
- Direction changes are instant (React re-render, no app restart)
- The `dir` prop on any component creates a nested `DirectionProvider`

### Native RTL: React Native mirrors, expo-rtl sets `direction`

Everything about flipping below describes phones where React Native lays out LTR. When `I18nManager.isRTL` is true (default on RTL phones from Expo SDK 58), React Native mirrors every style itself, and flipping again would undo it. There, `useRTLDirection()` returns a non-null `layout: { own, parent }` and `transform/nativeLayout.ts` replaces `flipStyle`:
- Styles are left alone, except what React Native never mirrors: transforms, and `textAlign` on TextInput.
- The outermost component, and any whose direction differs from the one its parent is laid out in, gets the `direction` style. `NativeLayoutContext` tracks that direction; `provideDirection()` always provides it in native RTL so a language switch doesn't remount children.
- On such a component, Yoga resolves absolute offsets and `auto` margins with the parent's direction (so they are swapped), plain margins with its own (left alone), and relative offsets depending on the parent's `flexDirection` (so they become a `translateX`). These rules were found by comparing layouts in React Native's own Yoga; re-check them there before changing `placeInParent`.
- On iOS, `borderLeftWidth`/`borderRightWidth` become `borderStartWidth`/`borderEndWidth` in RTL: React Native reserves their space on the mirrored side but draws them on the original one.
- Horizontal FlatList/SectionList/VirtualizedList always stay in native RTL, because their JavaScript reads `I18nManager.isRTL`. In LTR they are mirrored by hand and `inverted`.
- Components that ignore `style` (TouchableWithoutFeedback) pass `appliesStyle: false`, so their children set the direction.

### createRTLComponent is the central factory

Most components are one-liners: `createRTLComponent(RNView)`. The factory:
1. Resolves direction via the shared `useRTLDirection()` hook (handles the `dir` prop, `noFlip`, and context inheritance)
2. Flips the `style` prop via `resolveStyle()`
3. Optionally flips `additionalStyleProps` (e.g. `contentContainerStyle`)
4. For `isTextLike`: injects `writingDirection` and default `textAlign` into style
5. For `isTextInput`: injects default `textAlign` but skips `writingDirection` (causes RN rendering bug where text disappears)
6. If `noFlip` is set, passes styles through unflipped
7. If `dir` prop is set, wraps element in a `DirectionProvider`
8. Includes `className?: string` in props type for NativeWind compatibility

Every component file annotates its export with an explicit type: `RTLComponent<XProps>` (exported from `createRTLComponent.tsx`, and as a type from the package root so that apps emitting declarations can name what the public `createRTLComponent` returns; without the root export they hit TS2742 too) for factory components, and `React.ForwardRefExoticComponent<… & React.RefAttributes<React.ComponentRef<typeof RNX>>>` for the hand-written ones. Since RN 0.87, `react-native` exports its generated "strict" TypeScript API by default. Left to inference, tsc expands props aliases such as `TouchableOpacityProps` into internal RN types it cannot import (TS2742, the build fails), or names types that exist in only one of the two type APIs. With the annotation, the generated `.d.ts` names only public types that exist in both, so the published types work on RN 0.72–0.86 (legacy types) and 0.87+ (strict types). Refs use `React.ComponentRef<typeof RNX>` because in the strict types `ScrollView`, `Image` and `Button` are values, so `RNScrollView` used as a type is the component, not its instance. `VirtualizedList` reads its props off `typeof RNVirtualizedList.prototype`: `VirtualizedListProps` is generic in the legacy types and not in the strict ones.

**Image is a special case** — it has a `flip` prop that adds `transform: [{ scaleX: -1 }]` for mirroring directional icons. It doesn't use `createRTLComponent`.

**DrawerLayoutAndroid is a special case** — it flips the `drawerPosition` prop (`left` ↔ `right`) in RTL, in addition to style flipping.

**Button is a special case** — RN Button has no `style` prop. It's wrapped only to participate in the direction context tree.

### createRTLAnimatedComponent for Animated.* components

`Animated.View`, `Animated.Text`, etc. need special handling because their transform arrays can contain `Animated.Value` objects (not plain numbers). The `createRTLAnimatedComponent` factory:
1. Reads direction from context (same as regular factory)
2. Flips static style properties via `flipStyle()`
3. For transforms: checks each value — if it's an `Animated.Value` (has `__getValue`), uses `Animated.multiply(value, -1)` instead of plain negation
4. Supports `dir` and `noFlip` props like regular components

### Style flipping is pure and cached

`flipStyle()` takes a flattened style object and returns a new one with:
- Physical property key swaps (marginLeft ↔ marginRight, left ↔ right, etc.)
- Logical property key swaps (marginStart ↔ marginEnd, paddingStart ↔ paddingEnd, start ↔ end, etc.)
- Value flips (flexDirection row ↔ row-reverse, textAlign left ↔ right / start ↔ end)
- Cross-axis alignment flips (flex-start ↔ flex-end) only in vertical layouts
- Transform negation (translateX, scaleX)

Results are cached in a `WeakMap` keyed by the input style object.

**Important: Logical properties ARE flipped.** React Native resolves `marginStart`/`marginEnd` etc. based on `I18nManager.isRTL`, not on expo-rtl's direction. So when React Native lays out LTR, these must be swapped manually. This is critical for NativeWind compatibility where classes like `ms-*`, `me-*`, `ps-*`, `pe-*` generate logical properties.

### Text and TextInput get default textAlign

When a Text or TextInput component has no explicit `textAlign` in its style, expo-rtl injects a default based on direction:
- RTL → `textAlign: "right"`
- LTR → `textAlign: "left"`

This ensures text aligns correctly even when using NativeWind `className` (where styles come from class names and may not include explicit `textAlign`).

For Text, `writingDirection` is also injected. For TextInput, `writingDirection` is skipped to avoid an RN bug where text disappears on direction change.

### RTLProvider combines i18n + direction

`RTLProvider` wraps `DirectionProvider`. When locale changes, it auto-resolves direction via `directionForLocale()`. It supports:

- **Uncontrolled mode** (`defaultLocale`): library manages state, `setLocale()` works
- **Controlled mode** (`locale`): app manages state, `setLocale()` is a no-op with `__DEV__` warning
- **Auto-detection**: when neither `locale` nor `defaultLocale` is passed, reads device locale via `expo-localization`
- **Persistence** (`persistLocale`): saves locale to `AsyncStorage` on every `setLocale()`, restores on mount
- **Async loading** (`loadTranslations`): lazy-loads translations per locale, caches results, preloads fallback chain

### Locale fallback chain

`buildFallbackChain(locale, fallbackLocale)` auto-expands regional subtags:
- `buildFallbackChain("ar-EG", "en")` → `["ar-EG", "ar", "en"]`
- `buildFallbackChain("zh-Hant-TW", ["en"])` → `["zh-Hant-TW", "zh-Hant", "zh", "en"]`

The `translate()` function iterates this chain to resolve keys. `fallbackLocale` can be a string or array.

### Auto-detection via expo-localization

`detectDeviceLocale()` uses a try/catch `require("expo-localization")` pattern. If the package is installed, it reads `getLocales()[0].languageTag` (v3+) or `locale` (v2). If not installed, returns `"en"`. This keeps expo-localization as an optional peer dependency.

### Persistence via AsyncStorage

`localeStorage.ts` uses the same try/catch `require()` pattern for `@react-native-async-storage/async-storage`. The storage key is `@expo-rtl/locale`. Read is async (useEffect on mount), so there's a brief render with the default locale before the persisted one loads. `isLocaleReady` in context tracks this.

### Async translation loading

When `loadTranslations` is provided:
1. On locale change, the provider checks which locales in the fallback chain haven't been loaded
2. Loads all missing locales in parallel via `Promise.all`
3. Caches results in state (never re-fetches a locale)
4. Tracks loading state via `isLoadingTranslations`
5. Shows `loadingFallback` while active locale is loading (optional)
6. Static `translations` prop takes precedence over async-loaded ones (merged per locale)
7. `loadedRef` (useRef) tracks loaded locales to avoid re-fetches across re-renders

A loader can carry a `LoaderController` under a symbol (`loaderController.ts`). Only `expo-rtl/expo-ai`'s does, the core never imports that entry point, and loaders without one behave as listed above. With one:
- `setLocale`, a change of a controlled `locale` and `retry()` are reported to it as a pick. The locale the provider starts with (default, persisted or detected) is not, and neither is the first controlled `locale` after `undefined`.
- Each locale's strings are applied as they arrive instead of after `Promise.all`, so a locale that downloads for minutes doesn't hold back the base strings. `isLoadingTranslations` still stays `true` until all have settled.
- A locale whose load failed counts as loaded, so effect re-runs don't retry it. On a pick, or when the controller signals (the model became available), the locales it reports as stale are loaded again.

### Translation system

- **Nested keys**: `t("settings.profile")` traverses `{ settings: { profile: "..." } }`
- **Interpolation**: `t("greeting", { name: "Ali" })` replaces `{{name}}`
- **Pluralization**: `t("items", { count: 5 })` resolves `items_other` via `getPluralRules()` (`pluralRules.ts`): the engine's `Intl.PluralRules`, or a built-in CLDR table by language when it is missing, as on Hermes. `test/i18n/pluralRules.test.ts` compares the table with Node's ICU
- **Fallback chain**: iterates `[locale, ...parents, ...fallbacks]` until a key is found
- **`__DEV__` warnings**: logs when a key is missing

### Type-safe translation keys

`DotPaths<T>` is a recursive template literal type that extracts all dot-notation paths from a nested object. `TranslationKeys<T>` applies it to a `Translations` object. Users opt in:

```tsx
const { t } = useRTL<TranslationKeys<typeof translations>>();
```

### NativeWind integration

The `expo-rtl/nativewind` entry point is a side-effect import that registers `cssInterop()` from `react-native-css-interop` for all 22 expo-rtl components. This tells NativeWind to convert `className` props to `style` props on our wrapped components.

The flow:
1. NativeWind's JSX transform (via `jsxImportSource: "nativewind"`) intercepts JSX rendering
2. For registered components, it converts `className` to resolved `style` objects
3. The resolved style is passed to our RTL component as a normal `style` prop
4. Our RTL component runs `resolveStyle()` on it, which flattens and flips for RTL

All className-generated styles are flipped exactly the same as inline styles, including logical properties (`ms-*`, `me-*`, etc.) which are critical since NativeWind/Tailwind uses them.

### Uniwind integration

`expo-rtl/uniwind` (`src/uniwind/index.tsx`) is a different integration *model* from NativeWind, because Uniwind has no global registration API. Instead of a side-effect import that patches existing components, `expo-rtl/uniwind` **exports its own pre-wrapped copies** of all 22 components, built at module load time with `withUniwind()` from the `uniwind` package. Apps import from `expo-rtl/uniwind` instead of `expo-rtl`:

```tsx
import { View, Text } from "expo-rtl/uniwind";
```

Each wrapped component is built as:
1. A thin inner function component that renders the plain expo-rtl component (`../components/View`, etc.) with `className`/`*ClassName` props stripped from its props
2. `withUniwind(innerComponent)` (auto mapping mode — no per-component config) wrapping that, which resolves `className`/`contentContainerClassName`/`imageClassName`/etc. into `style`-ish props based on naming convention alone (`isClassProperty`/`classToStyle` in uniwind's `withUniwindUtils`), then forwards everything (original props + resolved style props) to the inner component

The resolved `style`-ish prop reaches the plain expo-rtl component as an ordinary `style`/`contentContainerStyle`/etc. prop, which `resolveStyle()`/`flipStyle()` then flips for RTL exactly like inline styles — same as the NativeWind flow.

**Why `className` must be stripped before it reaches the plain component:** Uniwind's Metro resolver globally rewrites `import ... from "react-native"` to Uniwind's own patched components (`uniwind/components/*`), for *any* file that isn't inside `react-native` itself — including expo-rtl's own component files. If a raw `className` prop passed through unchanged, the (transparently patched) underlying RN primitive inside e.g. `src/components/ScrollView.tsx` would resolve that same `className` a second time, producing an *unflipped* style. For swapped logical properties (`marginStart`/`marginEnd`) the two resolutions don't even land on the same key, so both would apply simultaneously instead of one overriding the other. Stripping `className`/`*ClassName` in the inner wrapper (`omitClassNameProps` in `src/uniwind/index.tsx`) avoids this.

`FlatList` and `SectionList` are generic (`<T>`) components implemented as hand-typed `forwardRef` casts (not `createRTLComponent`), so they're wrapped the same way at runtime but get a hand-written generic type signature instead of flowing through `withUniwind`'s automatic prop-type inference. `Button` has no `style` prop and is re-exported unwrapped.

### On-device translation (expo-ai)

`expo-rtl/expo-ai` (`src/expo-ai/`) adds no provider of its own: it produces a `loadTranslations` function for `RTLProvider`, plus hooks for the language picker, the translation status and the model download. Design decisions:

- **Guarded require, even though it is an opt-in entry point.** Unlike `nativewind/` and `uniwind/`, nothing here imports `expo-ai` at runtime at module level. `getExpoAI()` does the `require()`, so an app without the package offers no AI languages instead of failing. Only type imports are top-level.
- **Resolve `{}` vs reject.** The loader resolves `{}` for "not on this device" (not an AI locale, or availability `unavailable`) and rejects for "not yet" (model not downloaded, errors that aren't about the strings, no usable string at all). A job that ended in `error` or `unavailable` is reported as stale, so a re-pick or `retry()` runs it again: neither answer sticks until restart.
- **Only a picked language starts a download.** The controller's `pick()` leaves a one-use grant for the locale, and a job that finds the model `downloadable` downloads it only with that grant (Android, `autoDownload` not false). A persisted or device-detected language has no grant and ends in `error`. No grant is needed to wait for a download that is already running.
- **Language support is asked per locale except on Android.** `languageRequirements()` passes `outputLanguage` on iOS and web. Android answers `language-support-unknown` whenever a language is named, so none is named there and the app opts languages in with `androidLocales`. Never derive Android support from the availability result.
- **One request at a time, app-wide.** Apple rejects overlapping requests on the system model, so `loader.ts` has a module-level queue. It is held per request, not per language, so a newly picked language isn't stuck behind the rest of the previous one. Jobs are also deduplicated per locale.
- **Batches.** Strings are sent as `{ s00, s01, … }` with a JSON schema requiring every key, at most `chunkSize` strings and about half the context window in characters. A failure that is about the strings (context window, refusal, invalid response) or a timeout splits the batch in half; a single string that still fails is dropped. `ERR_APP_BACKGROUND` waits for the foreground and retries.
- **The names are zero-padded** because expo-ai sorts schema properties by name on iOS. With `s0 … s29` the model was asked for `s0, s1, s10, …` and wrote strings under each other's names.
- **The prompt states the task, except on Android.** Given only the JSON object, Apple's model copies it back in the base language even though `instructions` say to translate (41 of 41 strings, against 1 to 3 with the task in the prompt). Gemini Nano was tested with the bare object, so its prompt is unchanged. Re-test there before unifying the two.
- **Output is capped on iOS** (`maximumOutputTokens`, one token per input character). In Japanese, Apple's model often closed its last string with 」 instead of `"` and wrote on inside it until the deadline, and the next request then had to wait too (228 s for one language). An instruction about the closing quote makes it rare; the cap and the validation catch the rest. Browsers reject the option.
- **Copies are not translations.** When more than half of a batch's phrases (two words or more) come back unchanged, the batch is split like a failed one (`isMostlyCopied`), so an untranslated language isn't cached as done. Not applied between variants of one language (`en` into `en-GB`).
- **Validation before display.** A translation must contain the source's `{{placeholders}}` and no unknown ones (`isValidTranslation`), and no stray braces or wrapping quotes that the source doesn't have (JSON leaking into the string). A rejected string is asked for once more, then dropped, and `t()` falls back. `{{count}}` is optional only in plural forms that can spell the number out.
- **Plural families** (`key_one` + `key_other`) gain the categories the target language has. They come from `getPluralRules()`, the same rules `t()` selects with, so an added form is one `t()` can pick. A form used for several numbers is translated from `_other` when its own text has no `{{count}}` ("1 item" would otherwise show for 21 in Russian).
- **The prompt names languages in words.** `languageName()` uses `Intl.DisplayNames`, or a built-in table of English names when the engine has none (Hermes), since a small model does better with "French" than with "fr".
- **Cache.** One AsyncStorage record per `locale` + hash of `baseTranslations`, written after every request so a job resumes. `done: true` means every string was translated or dropped. Bump `VERSION` in `cache.ts` when the prompt or the record shape changes. The hook offers a locale with a `done` record without asking the model.
- **One download path.** A picked language and `download()` both call `prepareAsync` through `model.ts`, into one module-level store read with `useSyncExternalStore`, because there is one system model and a download outlives the screen (and the language choice) that started it. Mounting a hook only reads availability. After `ERR_APP_BACKGROUND` the download waits for the foreground and calls `prepareAsync` again, which re-attaches to ML Kit's download. A stall (no progress event for `stallTimeoutMs`) shows as an error but doesn't abort, since ML Kit may only have stopped reporting; a retry aborts it, and callbacks of a superseded attempt are ignored. A re-check never replaces a running download, and replaces a download's error only with `available` or `unavailable`.
- **The status hook reads the loader.** `useExpoAITranslationStatus` finds it through `I18nLoaderContext` and reads its per-locale job state, which is why the loader must be passed to `loadTranslations` unwrapped (the controller is lost too). It says `ready` only once the provider has applied the job's map, so a splash screen doesn't drop before the strings are on screen.
- **The picker re-checks on a revision number** that the store raises each time the model becomes available; `RTLProvider` reloads stale locales on the same signal. It is an effect dependency but not part of the picker hook's `signature`, so the current list stays on screen during the re-check. On Android with `autoDownload`, a `downloadable` or `downloading` model already counts as ready for the list.
- **`generateAsync` and `prepareAsync` are called through local types** (`Generate`, `Prepare`), and the peer range is `>=0.3`. A breaking change in expo-ai 0.x won't fail typecheck, so re-test on a device when bumping it.

## Entry points

| Import path | Use case |
|------------|----------|
| `expo-rtl` | Full library — 22 components, hooks, i18n, utilities, types, factories |
| `expo-rtl/i18n` | i18n only — RTLProvider, useRTL, formatting, detection, no components |
| `expo-rtl/nativewind` | Side-effect import — registers cssInterop for all 22 components |
| `expo-rtl/uniwind` | Exports pre-wrapped, Uniwind-enabled versions of all 22 components (not a side-effect import) |
| `expo-rtl/expo-ai` | On-device translation — loader for `RTLProvider`, language-picker hook, translation status hook, model download hook, availability check |

## Component inventory (22 components)

| Component | Implementation | Options / Notes |
|-----------|---------------|-----------------|
| View | `createRTLComponent` | Default |
| Text | `createRTLComponent` | `{ isTextLike: true }` — adds writingDirection + default textAlign |
| TextInput | `createRTLComponent` | `{ isTextInput: true }` — default textAlign, skips writingDirection |
| Pressable | `createRTLComponent` | Default |
| TouchableOpacity | `createRTLComponent` | Default |
| TouchableHighlight | `createRTLComponent` | Default |
| TouchableWithoutFeedback | `createRTLComponent` | Default |
| TouchableNativeFeedback | `createRTLComponent` | Default (Android only) |
| Modal | `createRTLComponent` | Default |
| Switch | `createRTLComponent` | Default |
| ActivityIndicator | `createRTLComponent` | Default |
| KeyboardAvoidingView | `createRTLComponent` | Default |
| VirtualizedList | `createRTLComponent` | `{ additionalStyleProps: ["contentContainerStyle"] }` |
| RefreshControl | `createRTLComponent` | Default |
| SafeAreaView | `createRTLComponent` | Wraps `react-native-safe-area-context`'s SafeAreaView (optional peer dep, guarded `require()`); without it, a fallback that renders RN's deprecated core SafeAreaView (or `View` once RN removes it), looked up on first render so the import never triggers RN's deprecation warning. The fallback drops `edges`/`mode` |
| ScrollView | Custom forwardRef | Horizontal RTL: `row-reverse` content, opens scrolled to the right-hand end (edge case 4); contentContainerStyle flipping |
| FlatList | Custom forwardRef | Horizontal RTL scroll positioning, contentContainerStyle + columnWrapperStyle flipping |
| SectionList | Custom forwardRef | contentContainerStyle flipping |
| Image | Custom forwardRef | `flip` prop for mirroring, no createRTLComponent |
| ImageBackground | Custom forwardRef | `flip` prop, imageStyle flipping |
| DrawerLayoutAndroid | Custom forwardRef | Flips `drawerPosition` (left ↔ right) in RTL |
| Button | Custom forwardRef | No style prop, direction context participation only |

## Property flipping tables

### PROPERTY_SWAP (key swaps in RTL)

Physical:
- `marginLeft` ↔ `marginRight`
- `paddingLeft` ↔ `paddingRight`
- `borderLeftWidth` ↔ `borderRightWidth`
- `borderLeftColor` ↔ `borderRightColor`
- `borderTopLeftRadius` ↔ `borderTopRightRadius`
- `borderBottomLeftRadius` ↔ `borderBottomRightRadius`
- `left` ↔ `right`

Logical (swapped because React Native resolves them as LTR; not in native RTL):
- `marginStart` ↔ `marginEnd`
- `paddingStart` ↔ `paddingEnd`
- `borderStartWidth` ↔ `borderEndWidth`
- `borderStartColor` ↔ `borderEndColor`
- `borderTopStartRadius` ↔ `borderTopEndRadius`
- `borderBottomStartRadius` ↔ `borderBottomEndRadius`
- `start` ↔ `end`

### VALUE_FLIP (value swaps in RTL)

- `flexDirection`: `"row"` ↔ `"row-reverse"`
- `textAlign`: `"left"` ↔ `"right"`, `"start"` ↔ `"end"`

### CROSS_AXIS_FLIP (only in vertical layouts)

- `alignSelf`: `"flex-start"` ↔ `"flex-end"`
- `alignItems`: `"flex-start"` ↔ `"flex-end"`

### NEGATE_TRANSFORMS

- `translateX`, `scaleX`

## Known behaviors and edge cases

1. **TextInput writingDirection bug**: Changing `writingDirection` at runtime on a native TextInput causes text to disappear until re-focused. TextInput uses `isTextInput: true` to skip it. Text alignment is handled by default `textAlign` injection instead.

2. **Cross-axis alignment only flips in vertical layouts**: `alignItems: "flex-start"` flips to `"flex-end"` only when `flexDirection` is `column` (default) or `column-reverse`. In `row`/`row-reverse` layouts, the cross-axis is vertical, so flipping would swap top ↔ bottom (wrong).

3. **row-reverse double-flip**: `flexDirection: "row-reverse"` becomes `"row"` in RTL, which maintains the visual order. This is intentional — in an RTL context, "reverse" means LTR order.

4. **Horizontal ScrollView start position**: In RTL, `ScrollView` adds `flexDirection: "row-reverse"` to `contentContainerStyle`, so the first item sits at the right-hand end of the content. A native scroll view still opens at offset 0 (the left-hand end), which would show the last items first. So `ScrollView` records its own width (`onLayout`) and its content width (`onContentSizeChange`), and once both are known calls `scrollTo({ x: content - layout, animated: false })`. It keeps following that end while the content grows (images loading, items added) and stops after the user's first drag (`onScrollBeginDrag`), so it never jumps after the user has scrolled. It does nothing in LTR, with `noFlip`, or when the app passes its own `contentOffset`. When the direction changes at runtime (`dir`, `noFlip` or the provider), it scrolls one frame later to the start of the new direction (the right-hand end in RTL, 0 in LTR), even if the user had scrolled; the sizes are unchanged then, so no layout event would trigger it. The app's own `onLayout`, `onContentSizeChange` and `onScrollBeginDrag` still run, and the `ref` is still the React Native `ScrollView` instance. Offsets stay physical (measured from the left). FlatList and SectionList work differently: they toggle `inverted` (`getEffectiveInverted`), which mirrors the list with a `scaleX: -1` transform, so offset 0 is their logical start.

5. **WeakMap caching in flipStyle**: Flipped results are cached keyed by the original style object reference. This works well with `StyleSheet.create()` (stable references) but not with inline objects (new ref each render). This is acceptable — inline styles are fast to flip anyway.

6. **`useDirection()` throws if no provider**: This is intentional. Apps must wrap their tree in `DirectionProvider` or `RTLProvider`.

7. **Animated.multiply stacking**: Safe — `resolveAnimatedStyle` runs fresh on each render with the raw props. It does not mutate or accumulate on the animated value.

8. **Persistence hydration timing**: AsyncStorage read is async, so there's one render with the default/detected locale before the persisted one loads. `isLocaleReady` tracks this.

9. **Async loading effect dependencies**: The `fallbackChain` array is memoized via `useMemo`, and `loadedRef` prevents re-fetches. This avoids infinite loops in the loading effect.

10. **Optional dependencies use try/catch require()**: `expo-localization`, `@react-native-async-storage/async-storage`, `react-native-safe-area-context` and `expo-ai` are loaded via `try { require(...) } catch { ... }`. This is the standard React Native pattern for optional deps. A top-level `import` of one (even through a re-exported component) makes it required for every app that imports `expo-rtl`; `test/components/safeAreaViewFallback.test.tsx` pins this for safe-area-context. Metro only tolerates a missing module inside `try` when `transformer.allowOptionalDependencies` is on: Expo's Metro config enables it, bare React Native's default config does not.

11. **Logical properties are swapped in RTL**: Unlike the common approach of leaving `marginStart`/`marginEnd` untouched, expo-rtl swaps them when React Native lays out LTR, because it would resolve them as LTR. This is essential for NativeWind compatibility.

12. **Default textAlign injection**: Text and TextInput components get a default `textAlign` based on direction when none is explicitly set. This ensures correct alignment when using NativeWind `className` without explicit text alignment classes.

## Automated tests

`npm test` runs Jest (`@react-native/jest-preset`, React Native Testing Library) over `test/`:

- `test/transform/`: `flipStyle` (every swap, value flip, cross-axis rule, transform negation, purity and caching) and `resolveStyle`; also checks that the `propertyMap` tables are symmetric
- `test/i18n/`: `translate` (fallback chain, nested keys, plural categories with and without `Intl.PluralRules`), `interpolate`, `buildFallbackChain`, `directionForLocale`, formatting, `getEffectiveInverted`, and `RTLProvider`'s loading state when the locale changes mid-load (`loadingState.test.tsx`)
- `test/expo-ai/`: the loader (batching, retries, cache, queue), string handling (plurals, placeholder validation), language names, `useExpoAITranslationLocales`, `useExpoAITranslationModel` (stall, retry, picker refresh), auto-download and `useExpoAITranslationStatus` (pick vs launch, failed and stalled downloads, backgrounding), and the entry point without `expo-ai` installed. `expo-ai` is mocked; no test talks to a real model
- `test/components/`: rendered behavior. `nativeRTL.test.tsx` covers phones where React Native itself lays out RTL. It checks `dir`/`noFlip`, `DirectionProvider` resolution, that Text gets `writingDirection` and TextInput never does, horizontal ScrollView (including its RTL start position, `scrollViewStartPosition.test.tsx`), and that `expo-rtl/uniwind` strips `className`/`*ClassName`. `uniwind` is replaced by a small mock of `withUniwind` auto mode.

Babel for Jest is configured inline in `jest.config.js` (bob's build ignores Babel config files). `test/tsconfig.json` typechecks the tests as part of `npm run typecheck`. CI (`.github/workflows/ci.yml`) runs build, typecheck, tests and `npm pack --dry-run` on pushes to main and on PRs.

## Test app

Located at `../test-app/`. Contains 5 tabs with 68 test scenarios covering:
- **Layout tab (1-8, 26-30)**: Flex row, margins, padding, text alignment, absolute positioning, borders, radius, transforms, alignment, nested rows, Pressable/TouchableOpacity, row-reverse, asymmetric borders, alignSelf
- **Scroll tab (9-12, 31-33)**: Horizontal ScrollView, FlatList, SectionList, settings list, chat bubbles, notification cards, progress bars
- **Opt-out tab (13-19, 34-38)**: noFlip on views/text/margins, nested direction overrides, Image flip, TextInput, controlled TextInput, useIsRTL, Switch, deep nesting, absolute corners
- **i18n tab (20-25, 39-45, 52-53)**: useRTL hook, translations, interpolation, pluralization, number/date formatting, nested keys, auth translations, error messages, shopping cart, relative time, mixed bidi text, locale-aware formatting, missing key warnings, provider status (isLocaleReady/isLoadingTranslations), fallback chain info
- **NativeWind tab (46-68)**: All 22 components with className — flex row, padding/margin, text alignment, card layout, TextInput, Pressable buttons, notification list, mixed className+style, TouchableOpacity, TouchableHighlight, horizontal FlatList, SectionList, Switch rows, ActivityIndicator, ImageBackground overlay, logical start/end classes, noFlip with className, chat bubbles, settings list (mixed touchables), horizontal ScrollView, product card grid, Button, RefreshControl

A second app, `../test-app-uniwind/`, demos the Uniwind integration (`expo-rtl/uniwind`) instead. It's a standalone single-screen Expo app (no react-navigation) with 22 numbered scenarios (U1-U22) covering the same kind of ground as the NativeWind tab above — plus `imageClassName` on `ImageBackground`, which is unique to the Uniwind entry (Uniwind's auto `*ClassName -> *Style` mapping resolves it for free; the NativeWind entry only maps the outer `className`). It's separate from `../test-app/` because Uniwind (tailwindcss >=4, its own Metro resolver via `withUniwindConfig`) and NativeWind (tailwindcss 3.4, `withNativeWind` Metro plugin, `nativewind/babel` + `jsxImportSource`) can't coexist in one app's Metro/Babel config. See `../test-app-uniwind/CLAUDE.md` for setup details and the full scenario inventory.

## Dependencies

- **Peer**: `react >= 18`, `react-native >= 0.72`
- **Optional peer**: `react-native-safe-area-context >= 4.0.0`, `expo-localization >= 5.0.0`, `@react-native-async-storage/async-storage >= 1.17.0`, `nativewind`, `react-native-css-interop`, `uniwind >= 1`, `expo-ai >= 0.3`
- **Dev**: `@types/react`, `typescript`, `uniwind` and `expo-ai` (for typechecking `src/uniwind/index.tsx` and `src/expo-ai/` — not runtime dependencies of the built package); for tests: `jest`, `babel-jest`, `@types/jest`, `@react-native/babel-preset`, `@react-native/jest-preset` (react-native no longer ships its own Jest preset), `@testing-library/react-native`, `react-test-renderer`
- **Runtime**: Zero dependencies. Everything uses React Native and browser `Intl` APIs (supported by Hermes).

## How to add a new wrapped component

1. Create `src/components/MyComponent.tsx`:
   ```tsx
   import { MyComponent as RNMyComponent, type MyComponentProps } from "react-native";
   import { createRTLComponent, type RTLComponent } from "./createRTLComponent";
   export const MyComponent: RTLComponent<MyComponentProps> =
     createRTLComponent<MyComponentProps>(RNMyComponent);
   ```
   Keep the explicit `RTLComponent<…>` annotation; "createRTLComponent is the central factory" explains why.
2. Export from `src/index.ts`
3. If NativeWind support is needed, add `cssInterop()` call in `src/nativewind/interop.ts`
4. If Uniwind support is needed, add `export const MyComponent: RTLUniwindComponent<typeof RTLMyComponent> = withRTLUniwind(RTLMyComponent);` in `src/uniwind/index.tsx` (see the `withRTLUniwind` helper there; generic components like `FlatList`/`SectionList` need the hand-typed pattern instead)

## How to add a new RTL language

Add the BCP 47 language subtag to the `RTL_LANGUAGES` set in `src/i18n/localeDirection.ts`.

## How style flipping works (for adding new properties)

1. **Key swap**: Add to `PROPERTY_SWAP` in `src/transform/propertyMap.ts` (e.g. `newPropLeft: "newPropRight"`)
2. **Value flip**: Add to `VALUE_FLIP` (e.g. `propName: { "valueA": "valueB", "valueB": "valueA" }`)
3. **Cross-axis only**: Add to `CROSS_AXIS_FLIP` (only flips in vertical flex layouts)
4. **Transform negation**: Add to `NEGATE_TRANSFORMS` set

## How the RTLProvider state flows

```
RTLProvider props
  ├── locale (controlled) OR defaultLocale/detectDeviceLocale() (uncontrolled)
  ├── persistLocale → loadPersistedLocale() on mount → setInternalLocale()
  ├── activeLocale = controlled ?? internal
  ├── buildFallbackChain(activeLocale, fallbackLocale) → fallbackChain[]
  ├── loadTranslations → loads missing locales in fallbackChain → asyncTranslations
  ├── merge staticTranslations + asyncTranslations → mergedTranslations
  ├── directionForLocale(activeLocale) → direction
  └── I18nContext.Provider { locale, fallbackChain, translations, setLocale, isLocaleReady, isLoadingTranslations }
       └── DirectionProvider { dir: direction }
            └── children (or loadingFallback while loading)
```
