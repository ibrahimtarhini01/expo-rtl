# expo-rtl

**RTL (right-to-left) support for Expo and React Native — per-component, no restart required.**

Add Arabic, Hebrew, and other RTL language support to your Expo or React Native app without restarting. Unlike `I18nManager.forceRTL()`, expo-rtl flips layout **per component** using React context — so you can mix LTR and RTL in the same screen.

22 drop-in replacements for React Native components (`View`, `Text`, `FlatList`, `ScrollView`, etc.) that automatically flip styles, margins, padding, borders, transforms, and text direction. Works with **NativeWind** and **Uniwind** (Tailwind CSS for React Native) out of the box.

Includes a full **i18n system**: translations with interpolation and pluralization, locale auto-detection, AsyncStorage persistence, fallback chains (`ar-EG → ar → en`), async loading, and locale-aware `formatNumber` / `formatDate`.

## Demo

| Layout Flipping | i18n & Translations | RTL Animations |
|:---:|:---:|:---:|
| ![Layout Demo](demo-layout.gif) | ![i18n Demo](demo-i18n.gif) | ![Animation Demo](demo-animation.gif) |
| Styles, margins, and flex direction flip automatically | Switch locale live — Arabic, Hebrew, English | translateX and scaleX auto-negate in RTL |

## Why expo-rtl instead of I18nManager?

| | `I18nManager.forceRTL()` | `expo-rtl` |
|---|---|---|
| **Granularity** | App-wide only | Per-component (`dir` prop) |
| **Restart required** | Yes | No |
| **Mix LTR + RTL** | Not possible | Nested direction overrides |
| **NativeWind support** | Manual | Automatic |
| **i18n built-in** | No | Translations, pluralization, formatting |
| **Style flipping** | Partial (only logical props) | All physical + logical + transforms |

## Features

- **Drop-in components** — `View`, `Text`, `TextInput`, `ScrollView`, `FlatList`, `Image`, and 16 more
- **Per-component direction** — flip individual subtrees with the `dir` prop, no global restart
- **Style flipping** — margins, padding, borders, border-radius, absolute positioning, flexDirection, textAlign, alignItems/alignSelf, transforms, logical properties (start/end)
- **`noFlip` opt-out** — keep specific components LTR even inside an RTL subtree
- **Image mirroring** — `flip` prop for directional icons (arrows, chevrons)
- **Built-in i18n** — translations with `{{var}}` interpolation, pluralization (`_one`/`_other`), nested dot-notation keys
- **Locale auto-detection** — reads device locale via `expo-localization` (optional)
- **Locale persistence** — saves locale choice to `AsyncStorage` (optional)
- **Locale fallback chain** — regional fallbacks like `ar-EG → ar → en` auto-expanded from subtags
- **Async translation loading** — lazy-load translations per locale via `loadTranslations`
- **On-device translation** — optional `expo-rtl/expo-ai` entry point that translates your base language file with the phone's own AI model ([details and limits](#on-device-translation-with-expo-ai))
- **Locale-aware formatting** — `formatNumber()` and `formatDate()` powered by `Intl`
- **Type-safe translations** — autocomplete on `t()` keys via `TranslationKeys<typeof translations>`
- **NativeWind support** — optional `className` interop with full RTL flipping
- **Uniwind support** — optional pre-wrapped `className`-aware components (`expo-rtl/uniwind`) with full RTL flipping
- **Animated components** — factory for RTL-aware animated components with auto-negated translateX/scaleX

## Installation

```bash
npm install expo-rtl
```

Peer dependencies:

```bash
npm install react react-native
# Optional:
npm install react-native-safe-area-context  # for SafeAreaView (without it, falls back to RN's deprecated SafeAreaView)
npm install expo-localization               # for auto-detecting device locale
npm install @react-native-async-storage/async-storage  # for persisting locale
npm install nativewind                     # for NativeWind v4
npm install uniwind tailwindcss                  # for Uniwind
npx expo install expo-ai                   # for on-device translation (needs a development build)
```

## Quick Start

### 1. Wrap your app

```tsx
import { RTLProvider } from "expo-rtl";

const translations = {
  en: {
    greeting: "Hello {{name}}!",
    items_one: "{{count}} item",
    items_other: "{{count}} items",
    settings: { title: "Settings", profile: "Profile" },
  },
  ar: {
    greeting: "مرحبا {{name}}!",
    items_one: "عنصر {{count}}",
    items_other: "{{count}} عناصر",
    settings: { title: "الإعدادات", profile: "الملف الشخصي" },
  },
};

export default function App() {
  return (
    <RTLProvider defaultLocale="en" fallbackLocale="en" persistLocale translations={translations}>
      <MyApp />
    </RTLProvider>
  );
}
```

### 2. Use components and hooks

```tsx
import { View, Text, Image, useRTL } from "expo-rtl";

function MyScreen() {
  const { t, direction, locale, setLocale, formatNumber } = useRTL();

  return (
    <View style={{ flexDirection: "row", gap: 12, paddingLeft: 16 }}>
      <Image
        flip
        source={require("./arrow-right.png")}
        style={{ width: 24, height: 24 }}
      />
      <Text>{t("greeting", { name: "Ali" })}</Text>
      <Text>{t("items", { count: 5 })}</Text>
      <Text>{formatNumber(1234.56)}</Text>
    </View>
  );
}
```

When `locale` is `"ar"`, the row reverses, `paddingLeft` moves to the right, the arrow image mirrors, and all text renders in Arabic.

## Components

All components are drop-in replacements for their React Native equivalents. They accept all original props plus:

| Prop | Type | Description |
|------|------|-------------|
| `dir` | `"ltr" \| "rtl" \| "auto"` | Override direction for this component and its children |
| `noFlip` | `boolean` | Opt out of style flipping (children still flip) |
| `className` | `string` | NativeWind class name (requires `expo-rtl/nativewind` import) |

**Available components (22):**

`View`, `Text`, `TextInput`, `ScrollView`, `FlatList`, `SectionList`, `VirtualizedList`, `Pressable`, `TouchableOpacity`, `TouchableHighlight`, `TouchableWithoutFeedback`, `TouchableNativeFeedback`, `Image`, `ImageBackground`, `SafeAreaView`, `KeyboardAvoidingView`, `Modal`, `Switch`, `ActivityIndicator`, `Button`, `DrawerLayoutAndroid`, `RefreshControl`

### Special components

**Image / ImageBackground** — has an additional `flip` prop:

```tsx
// Mirrors the image horizontally in RTL (useful for arrows, chevrons)
<Image flip source={require("./chevron-right.png")} />
```

**DrawerLayoutAndroid** — automatically flips `drawerPosition` (`left` ↔ `right`) in RTL.

**Button** — wrapped for direction context participation (no style prop on RN Button).

### Animated Components

Use `createRTLAnimatedComponent()` to wrap any animated component. It auto-negates `translateX` and `scaleX` in RTL, including `Animated.Value` objects:

```tsx
import { createRTLAnimatedComponent } from "expo-rtl";
import { Animated } from "react-native";

const RTLAnimatedView = createRTLAnimatedComponent(Animated.View);

function SlideIn() {
  const slideX = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // translateX: 200 slides right in LTR, left in RTL — automatically
    Animated.spring(slideX, { toValue: 200, useNativeDriver: true }).start();
  }, []);

  return (
    <RTLAnimatedView style={{ transform: [{ translateX: slideX }] }}>
      <Text>Slides the correct direction</Text>
    </RTLAnimatedView>
  );
}
```

### ScrollView / FlatList

Horizontal scroll components automatically start from the correct side in RTL. `contentContainerStyle` is also flipped.

In RTL, a horizontal `ScrollView` lays its content out right to left and opens scrolled to the right-hand end, so the first item is visible. It stays there while the content loads or grows, until the user scrolls, and moves to the new start when the direction changes at runtime. Pass `contentOffset` to choose the starting position yourself. Scroll offsets (`scrollTo`, `onScroll`) are still measured from the left.

## Automatic Style Flipping for RTL

When direction is RTL, these style properties are automatically transformed:

| Category | What flips |
|----------|-----------|
| **Physical properties** | `marginLeft` ↔ `marginRight`, `paddingLeft` ↔ `paddingRight`, `borderLeftWidth` ↔ `borderRightWidth`, `borderLeftColor` ↔ `borderRightColor`, `left` ↔ `right` |
| **Logical properties** | `marginStart` ↔ `marginEnd`, `paddingStart` ↔ `paddingEnd`, `borderStartWidth` ↔ `borderEndWidth`, `borderStartColor` ↔ `borderEndColor`, `start` ↔ `end` |
| **Border radius (physical)** | `borderTopLeftRadius` ↔ `borderTopRightRadius`, `borderBottomLeftRadius` ↔ `borderBottomRightRadius` |
| **Border radius (logical)** | `borderTopStartRadius` ↔ `borderTopEndRadius`, `borderBottomStartRadius` ↔ `borderBottomEndRadius` |
| **Values** | `flexDirection: "row"` ↔ `"row-reverse"`, `textAlign: "left"` ↔ `"right"` / `"start"` ↔ `"end"` |
| **Alignment** | `alignItems`/`alignSelf`: `"flex-start"` ↔ `"flex-end"` (only in vertical layouts) |
| **Transforms** | `translateX` and `scaleX` are negated (supports `Animated.Value`) |
| **Text defaults** | Text and TextInput get direction-aware `textAlign` and `writingDirection` automatically |

> **Note on logical properties:** React Native resolves `marginStart`/`marginEnd` etc. via `I18nManager`, not the direction expo-rtl gives a component. So these properties are swapped by expo-rtl to ensure correct behavior in per-component RTL mode. This is important for NativeWind classes like `ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`.

### Arabic and Hebrew phones (native RTL, Expo SDK 58+)

Since Expo SDK 58, React Native itself lays the app out RTL when the phone's language is RTL (`I18nManager.isRTL` is `true`). expo-rtl detects this and lets React Native do the mirroring instead of flipping styles a second time. Components whose direction is different, such as an English UI on an Arabic phone or a `dir="ltr"` section, get React Native's `direction` style. There is nothing to configure, and switching language still needs no restart.

Good to know:

- Plain `react-native` components outside any expo-rtl component follow the phone's language, not your app's. To keep native RTL off entirely, set `supportsRTL: false` in the [`expo-localization` config plugin](https://docs.expo.dev/guides/localization/).
- `alignSelf` on a component whose `dir` differs from its parent's follows the parent's direction, as in CSS.
- `createRTLComponent` needs the wrapped component to apply its `style` prop. If it doesn't, pass `appliesStyle: false`.
- `flipStyle()` always flips. In your own components use `resolveStyle(style, direction)`, which handles native RTL.

## RTLProvider

The provider supports controlled and uncontrolled modes:

```tsx
// Uncontrolled — library manages locale state (recommended)
<RTLProvider defaultLocale="en" fallbackLocale="en" translations={translations}>

// With auto-detection (no defaultLocale — reads device locale via expo-localization)
<RTLProvider fallbackLocale="en" translations={translations}>

// With persistence (saves locale to AsyncStorage, restores on restart)
<RTLProvider defaultLocale="en" persistLocale translations={translations}>

// Controlled — you manage locale state externally
<RTLProvider locale={myLocale} translations={translations}>

// With async translation loading
<RTLProvider
  defaultLocale="en"
  loadTranslations={(locale) => fetch(`/i18n/${locale}.json`).then(r => r.json())}
  loadingFallback={<LoadingScreen />}
>
```

| Prop | Type | Description |
|------|------|-------------|
| `defaultLocale` | `string` | Initial locale (uncontrolled mode). If omitted, auto-detects from device. |
| `locale` | `string` | Controlled locale |
| `fallbackLocale` | `string \| string[]` | Fallback when a key is missing. Supports chain: `["fr", "en"]` |
| `translations` | `Translations` | Static translation strings keyed by locale |
| `loadTranslations` | `(locale: string) => Promise<TranslationMap>` | Async loader for translations (cached per locale) |
| `loadingFallback` | `ReactNode` | Rendered while async translations load |
| `persistLocale` | `boolean` | Save/restore locale from AsyncStorage |

### Locale Auto-Detection

When no `locale` or `defaultLocale` is provided, the library auto-detects the device locale via `expo-localization`. If `expo-localization` is not installed, defaults to `"en"`.

### Locale Persistence

When `persistLocale` is true, every `setLocale()` call saves to `AsyncStorage`. On next app launch, the stored locale is restored. Requires `@react-native-async-storage/async-storage`.

### Locale Fallback Chain

Regional subtags are automatically expanded. For locale `"ar-EG"` with `fallbackLocale="en"`, the chain is:

```
ar-EG → ar → en
```

Keys are resolved by trying each locale in order. You can also provide an explicit array:

```tsx
<RTLProvider fallbackLocale={["fr", "en"]} ...>
```

### Async Translation Loading

Use `loadTranslations` to lazy-load translations per locale instead of bundling all locales:

```tsx
<RTLProvider
  defaultLocale="en"
  loadTranslations={async (locale) => {
    const response = await fetch(`https://api.example.com/i18n/${locale}`);
    return response.json();
  }}
  loadingFallback={<Text>Loading...</Text>}
>
```

- Each locale is loaded once and cached
- Fallback chain locales are preloaded in the background
- Static `translations` prop takes precedence over async-loaded ones
- `isLoadingTranslations` from `useRTL()` indicates loading state

## Hooks

### `useRTL<TKeys>()`

The main hook. Returns everything you need:

```tsx
const {
  direction,              // "ltr" | "rtl"
  locale,                 // current locale string
  setLocale,              // change locale (uncontrolled mode)
  t,                      // translation function
  formatNumber,           // locale-aware number formatting
  formatDate,             // locale-aware date formatting
  isLocaleReady,          // false while restoring from AsyncStorage
  isLoadingTranslations,  // true while async translations are loading
} = useRTL();
```

### `useDirection()`

Returns the current direction from the nearest `DirectionProvider`. Throws if no provider found.

```tsx
const direction = useDirection(); // "ltr" | "rtl"
```

### `useIsRTL()`

Shorthand boolean:

```tsx
const isRTL = useIsRTL(); // true | false
```

## i18n Translations and Pluralization

### Nested keys (dot notation)

```tsx
const translations = {
  en: {
    settings: {
      profile: "Profile",
      notifications: "Notifications",
    },
  },
};

t("settings.profile"); // "Profile"
```

### Interpolation

Use `{{var}}` placeholders:

```tsx
// "Hello Ali!"
t("greeting", { name: "Ali" });
```

### Pluralization

Append `_zero`, `_one`, `_two`, `_few`, `_many`, `_other` suffixes. The form is picked by the locale's plural rules: from `Intl.PluralRules` where the JS engine has it, and from built-in CLDR rules where it doesn't (Hermes), so no polyfill is needed:

```tsx
const translations = {
  en: {
    items_one: "{{count}} item",
    items_other: "{{count}} items",
  },
};

t("items", { count: 1 }); // "1 item"
t("items", { count: 5 }); // "5 items"
```

### Type-safe keys

Get autocomplete on translation keys:

```tsx
import type { TranslationKeys } from "expo-rtl";
import { translations } from "./translations";

const { t } = useRTL<TranslationKeys<typeof translations>>();
t("settings.profile");  // autocomplete
t("typo");              // TypeScript error
```

### Missing key warnings

In `__DEV__`, a `console.warn` is emitted when a translation key is not found.

## Locale-Aware Number and Date Formatting

```tsx
const { formatNumber, formatDate } = useRTL();

formatNumber(1234567.89);                           // "1,234,567.89" (en) / "١٬٢٣٤٬٥٦٧٫٨٩" (ar)
formatNumber(42.5, { style: "currency", currency: "USD" }); // "$42.50" / "٤٢٫٥٠ US$"
formatDate(new Date());                              // "3/21/2026" (en) / "٢١‏/٣‏/٢٠٢٦" (ar)
formatDate(new Date(), { weekday: "long", month: "long", day: "numeric" });
```

## On-device translation with expo-ai

`expo-rtl/expo-ai` translates your app into other languages on the phone itself, using the system language model through [`expo-ai`](https://www.npmjs.com/package/expo-ai) (Gemini Nano on Android, Apple's model on iOS). You write one language file, there is no server and no API key.

It is opt-in and experimental: `expo-ai` is pre-1.0, needs a development build (in Expo Go no AI languages are offered) and a device that has a system model. It has been tested with expo-ai 0.4.0 on Expo SDK 59 on a Galaxy S26 Ultra and on the iOS 27 Simulator (not yet on an iPhone). The model download and `useExpoAITranslationStatus` have only been tested against a mock.

### Usage

```bash
npx expo install expo-ai @react-native-async-storage/async-storage
```

```tsx
import { RTLProvider, useRTL, View, Text, Pressable } from "expo-rtl";
import {
  createExpoAITranslationLoader,
  useExpoAITranslationLocales,
  type ExpoAITranslationOptions,
} from "expo-rtl/expo-ai";
import en from "./locales/en.json";
import ar from "./locales/ar.json";

const aiOptions: ExpoAITranslationOptions = {
  baseLocale: "en",
  baseTranslations: en,
  bundledLocales: ["ar"], // you ship these, they are never sent to the model
  locales: ["fr", "de", "es", "ja"], // the model may translate into these
  androidLocales: ["fr", "de", "es", "ja"], // Android offers none unless listed here
  context: "A grocery delivery app",
};

// Create it once, outside any component
const loadTranslations = createExpoAITranslationLoader(aiOptions);

export default function App() {
  return (
    <RTLProvider
      defaultLocale="en"
      fallbackLocale="en"
      persistLocale
      translations={{ en, ar }}
      loadTranslations={loadTranslations}
    >
      <LanguagePicker />
    </RTLProvider>
  );
}

function LanguagePicker() {
  const { locale, setLocale } = useRTL();
  // "en" and "ar" right away, then the languages this device can translate into
  const { locales, isChecking } = useExpoAITranslationLocales(aiOptions);

  return (
    <View>
      {locales.map((code) => (
        <Pressable key={code} onPress={() => setLocale(code)}>
          <Text>{code === locale ? `• ${code}` : code}</Text>
        </Pressable>
      ))}
      {isChecking && <Text>Checking this device…</Text>}
    </View>
  );
}
```

Pass the loader to `loadTranslations` itself. Wrapped in another function, it still translates, but there is no automatic model download and `useExpoAITranslationStatus` always says `ready`.

### What happens when a language is picked

1. On Android, if Gemini Nano isn't on the phone yet, it is downloaded first. That is why AI languages are offered before the model is there (turn this off with `autoDownload: false`). On iOS an app can't start the download, so AI languages stay hidden until Apple's model is ready.
2. The strings of `baseTranslations` are sent to the model in batches. A translation that lost or invented a `{{placeholder}}`, or has leftovers of the model's JSON in it, is thrown away and asked for once more. If it is still wrong, that key shows in `fallbackLocale`. If the model mostly copies a batch instead of translating it, the batch is sent again in smaller parts. A language with more plural forms than your base file (`_few`, `_many`, …) gets those forms translated from your `_other` text.
3. The result is saved to AsyncStorage (if installed), so the next launch needs no model. An interrupted job resumes where it stopped. Changing `baseTranslations` translates again.
4. If this device can't translate into the language, or the download or the translation fails, the fallback language shows. Picking the language again, or calling `retry()`, tries again.

"Picked" means `setLocale`, a change of a controlled `locale`, or `retry()`. Nothing is downloaded on app launch: if the saved or detected language needs the model and the model isn't on the phone, the fallback language shows with the status `error` until the user picks the language again or `retry()` is called. If you restore a controlled `locale` from your own storage, leave it `undefined` until it is read: going from `"en"` to the saved language counts as a pick.

Each language's strings are applied as they arrive, so a slow language doesn't hold back the strings of your base language.

### Showing progress

`useExpoAITranslationStatus` tells you where the selected language is. Use it inside `RTLProvider`:

```tsx
import { Pressable, Text } from "expo-rtl";
import { useExpoAITranslationStatus } from "expo-rtl/expo-ai";

function TranslationBanner() {
  const { status, progress, retry } = useExpoAITranslationStatus();
  const percent = progress == null ? "" : ` ${Math.round(progress * 100)}%`;

  if (status === "downloading") return <Text>Downloading languages…{percent}</Text>;
  if (status === "translating") return <Text>Translating…{percent}</Text>;
  if (status === "error") {
    return (
      <Pressable onPress={retry}>
        <Text>Couldn't translate. Try again</Text>
      </Pressable>
    );
  }
  return null;
}
```

| `status` | Meaning |
|----------|---------|
| `downloading` | The model is downloading. `progress` is the downloaded fraction from 0 to 1, or `null` when the system doesn't say |
| `translating` | The language is being translated. `progress` is the share of strings done, from 0 to 1, or `null` when unknown |
| `ready` | The language's strings are on screen. Also the answer for the base and bundled languages |
| `error` | The download failed or made no progress for a minute, or translating failed. `retry()` tries again |
| `unavailable` | This device can't translate into the language right now. `retry()` checks again |

- `translating` is usually short (27 short strings took about 9 seconds on a Galaxy S26 Ultra), so a splash screen works.
- `downloading` can take minutes. Show a screen the user can skip, or a banner. The download keeps going if they switch back to another language, and leaving the app only pauses it.
- On `error`, show a retry button.

Use the hook for all of this, not `loadingFallback`: passing `loadingFallback` to `RTLProvider` would replace the whole app with it for the whole download.

### Options

Pass the same object to `createExpoAITranslationLoader` and `useExpoAITranslationLocales`.

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `baseLocale` | `string` | required | Locale of `baseTranslations` |
| `baseTranslations` | `TranslationMap` | required | The translations every other language is generated from |
| `locales` | `readonly string[]` | required | Locales the model may translate into. Exact tags: `"fr"` does not include `"fr-CA"` |
| `bundledLocales` | `readonly string[]` | none | Locales you ship translations for. Always offered, never sent to the model |
| `androidLocales` | `readonly string[]` | none | The subset of `locales` that may be translated on Android |
| `autoDownload` | `boolean` | `true` | Android: download the model when the user picks an AI language and the model isn't on the phone yet. With `false`, AI languages are offered once the model is ready |
| `context` | `string` | none | Short description of the app, given to the model |
| `chunkSize` | `number` | `30` | Maximum number of strings per model request |
| `cache` | `boolean` | `true` | Keep translations in AsyncStorage, when it is installed |
| `timeoutMs` | `number` | `120000` | Deadline for one model request, in milliseconds |
| `onProgress` | `(locale: string, done: number, total: number) => void` | none | Called after each model request with the number of strings handled so far |

### Downloading the model

You don't need this for the automatic download. If you set `autoDownload: false`, or want a download button of your own, `useExpoAITranslationModel` gives you the state of the model and a `download()` function. It is the same download, whoever starts it:

```tsx
import { Pressable, Text } from "expo-rtl";
import { useExpoAITranslationModel } from "expo-rtl/expo-ai";

function MoreLanguages() {
  const model = useExpoAITranslationModel();

  if (model.canDownload) {
    return (
      <Pressable onPress={model.download}>
        <Text>{model.status === "error" ? "Download failed. Try again" : "Download more languages"}</Text>
      </Pressable>
    );
  }
  if (model.status === "downloading") {
    const percent = model.progress == null ? "" : ` ${Math.round(model.progress * 100)}%`;
    return <Text>Downloading…{percent}</Text>;
  }
  return null;
}
```

| `status` | Meaning | `canDownload` |
|----------|---------|---------------|
| `checking` | Asking the system | `false` |
| `available` | The model is ready | `false` |
| `downloadable` | The model isn't on the phone yet | `true` |
| `downloading` | `progress` goes from 0 to 1, or is `null` when the system doesn't say | `false`, or `true` for a download left over from before the app was restarted (`download()` picks it up) |
| `not-ready` | iOS doesn't have its model ready. It downloads it by itself; an app can't start that | `false` |
| `unavailable` | This device can't run the model. `reason` says why, e.g. `"unsupported-device"` | `false` |
| `error` | The download or the check failed. `error` has a `code` and a `message` | `true` on Android and web |

- A download that reports no progress for a minute becomes an `error` with the code `ERR_DOWNLOAD_STALLED` (for a download you start with `download()`, change the minute with `useExpoAITranslationModel({ stallTimeoutMs })`). It isn't cancelled: if it was only silent, `status` recovers by itself. `download()` cancels it and tries again.
- Leaving the app pauses the download. It goes on when the user comes back.
- All components share one state, and the download keeps going when the screen that started it is closed.
- When the model becomes available, `useExpoAITranslationLocales` lists its languages right away, without being remounted.

### Known limits

- **Bundle Arabic and Hebrew yourself.** Apple's on-device model does not support Arabic, Hebrew, Persian, Urdu, Russian or Hindi (checked on macOS 27). Ship reviewed files for those and list them in `bundledLocales`. Nobody reviews what the model writes, so do the same for any language where the wording matters.
- **The model makes mistakes.** Expect a few odd or wrong words per language, especially for one-word labels, and now and then a string left in English.
- **Android can't say which languages its model knows.** You choose them in `androidLocales`. Try each one on a device before you list it.
- **The language list doesn't watch the model on its own.** `useExpoAITranslationLocales` checks when it mounts, and again when the app sees the model become available. A download in the app is noticed by itself. A model that arrives another way (Apple Intelligence turned on in Settings) is noticed while `useExpoAITranslationStatus` or `useExpoAITranslationModel` is mounted; without them, the list updates the next time the component mounts.
- **A partly translated language counts as finished.** Strings the model couldn't translate show in `fallbackLocale` and are not asked for again until `baseTranslations` changes. Only a language with no usable strings at all is retried.

## Mixing LTR and RTL in the Same Screen

Override direction for a subtree — all children inherit it:

```tsx
// Force this section to LTR inside an RTL app
<View dir="ltr" style={{ flexDirection: "row" }}>
  <Text>Always left-to-right</Text>
</View>
```

## RTL Support for NativeWind / Tailwind CSS

expo-rtl supports NativeWind v4 out of the box. All className styles are RTL-flipped just like inline styles.

### Setup

1. Install NativeWind v4:

```bash
npm install nativewind@^4 tailwindcss@~3
```

`nativewind` installs its own `react-native-css-interop`. If you also list it in your app's dependencies, use the exact version `nativewind` depends on. Two copies mean no `className` style applies at all.

2. Configure `babel.config.js`:

```js
module.exports = function (api) {
  api.cache(true);
  return {
    presets: [
      ["babel-preset-expo", { jsxImportSource: "nativewind" }],
      "nativewind/babel",
    ],
  };
};
```

3. Configure `tailwind.config.js`:

```js
module.exports = {
  content: ["./App.{js,jsx,ts,tsx}", "./screens/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: { extend: {} },
  plugins: [],
};
```

4. Create `global.css`:

```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```

5. Configure `metro.config.js`:

```js
const { withNativeWind } = require("nativewind/metro");
module.exports = withNativeWind(config, { input: "./global.css" });
```

6. Import in your entry file:

```tsx
import "./global.css";
import "expo-rtl/nativewind";  // registers cssInterop for all expo-rtl components
```

### Usage

```tsx
import { View, Text, Image, Pressable } from "expo-rtl";

// All className styles flip in RTL automatically
<View className="flex-row gap-4 pl-4">
  <Image flip source={chevron} className="w-4 h-4" />
  <Text className="text-left flex-1">Flips to right in RTL</Text>
</View>

// Logical classes work too (ms-*, me-*, ps-*, pe-*, start-*, end-*)
<View className="ms-4 pe-2">
  <Text className="text-start">Uses logical start/end</Text>
</View>

// noFlip works with className
<View noFlip className="flex-row gap-2">
  <Text>Always LTR</Text>
</View>
```

### Supported NativeWind classes

All Tailwind utility classes that map to directional styles are flipped:

- **Layout**: `flex-row`, `flex-row-reverse`
- **Spacing**: `ml-*`/`mr-*`, `pl-*`/`pr-*`, `ms-*`/`me-*`, `ps-*`/`pe-*`
- **Positioning**: `left-*`/`right-*`, `start-*`/`end-*`
- **Text**: `text-left`/`text-right`, `text-start`/`text-end`
- **Borders**: `border-l-*`/`border-r-*`, `border-s-*`/`border-e-*`, `rounded-l-*`/`rounded-r-*`, `rounded-s-*`/`rounded-e-*`
- **Alignment**: `items-start`/`items-end`, `self-start`/`self-end` (in vertical layouts)

## RTL Support for Uniwind

expo-rtl also ships pre-wrapped, RTL-aware components for [Uniwind](https://uniwind.dev), the Tailwind bindings from the Unistyles authors. `className` styles are flipped for RTL exactly like the NativeWind integration.

### Setup

1. Install Uniwind (see [uniwind.dev](https://uniwind.dev) for the full setup, including `metro.config.js` and `global.css`):

```bash
npm install uniwind tailwindcss
```

2. Unlike NativeWind, Uniwind has no global component registration API (`cssInterop`) — it patches core React Native components directly and provides a `withUniwind()` HOC for third-party ones. Because of that, **`expo-rtl/uniwind` is not a side-effect import**. Import components from it directly instead of from `expo-rtl`:

```tsx
import { View, Text, Image, Pressable } from "expo-rtl/uniwind";

// All className styles flip in RTL automatically
<View className="flex-row gap-4 pl-4">
  <Image flip source={chevron} className="w-4 h-4" />
  <Text className="text-left flex-1">Flips to right in RTL</Text>
</View>

// Logical classes work too (ms-*, me-*, ps-*, pe-*, start-*, end-*)
<View className="ms-4 pe-2">
  <Text className="text-start">Uses logical start/end</Text>
</View>
```

Every hook, provider, and non-visual export (`RTLProvider`, `useRTL`, `DirectionProvider`, i18n, etc.) still comes from the main `expo-rtl` package — only the 22 components have Uniwind-enabled counterparts under `expo-rtl/uniwind`.

### Extra `*ClassName` props

Uniwind auto-maps any prop ending in `ClassName` to its `*Style` counterpart, so in addition to `className`, these components also accept:

| Component(s) | Extra prop | Resolves to |
|---|---|---|
| `ScrollView`, `FlatList`, `SectionList`, `VirtualizedList`, `KeyboardAvoidingView` | `contentContainerClassName` | `contentContainerStyle` |
| `FlatList` | `columnWrapperClassName` | `columnWrapperStyle` |
| `ImageBackground` | `imageClassName` | `imageStyle` |

All of these are flipped for RTL the same way their `style`-prop equivalents are.

> **Note:** `Button` has no `style` prop, so `expo-rtl/uniwind` re-exports it unwrapped — it's included only so the import surface stays consistent with `expo-rtl`.

## Adding RTL Support to Custom Components

Wrap any React Native component with RTL support:

```tsx
import { createRTLComponent } from "expo-rtl";
import { MyCustomView } from "./MyCustomView";

export const RTLCustomView = createRTLComponent(MyCustomView, {
  additionalStyleProps: ["contentContainerStyle"], // optional
  isTextLike: true, // optional — adds writingDirection + default textAlign
  appliesStyle: false, // optional — only if MyCustomView ignores its style prop
});
```

The return type is exported as `RTLComponent<Props>` if you want to annotate it.

For animated custom components:

```tsx
import { createRTLAnimatedComponent } from "expo-rtl";
import { Animated } from "react-native";

const MyAnimatedBox = Animated.createAnimatedComponent(MyBox);
export const RTLAnimatedBox = createRTLAnimatedComponent(MyAnimatedBox);
```

## API Reference

### Exports from `"expo-rtl"`

| Export | Type | Description |
|--------|------|-------------|
| `View`, `Text`, etc. (22) | Component | RTL-aware drop-in replacements |
| `RTLProvider` | Component | i18n + direction provider |
| `DirectionProvider` | Component | Direction-only provider |
| `useRTL()` | Hook | Direction, locale, t(), formatting, status |
| `useDirection()` | Hook | Current direction |
| `useIsRTL()` | Hook | Boolean RTL check |
| `createRTLComponent()` | Factory | Wrap custom components |
| `createRTLAnimatedComponent()` | Factory | Wrap custom animated components |
| `flipStyle()` | Utility | Flip a style object for RTL |
| `resolveStyle()` | Utility | Flatten + conditionally flip |
| `directionForLocale()` | Utility | Locale string to direction |
| `detectDeviceLocale()` | Utility | Read device locale from expo-localization |
| `buildFallbackChain()` | Utility | Build locale fallback chain from subtags |
| `translate()` | Utility | Standalone translate function |
| `formatNumber()` | Utility | Standalone number formatter |
| `formatDate()` | Utility | Standalone date formatter |
| `Direction` | Type | `"ltr" \| "rtl"` |
| `DirectionProp` | Type | `"ltr" \| "rtl" \| "auto"` |
| `Translations` | Type | Translation object shape |
| `TranslationKeys<T>` | Type | Extract keys for type-safe `t()` |
| `DotPaths<T>` | Type | Dot-notation path extractor |

### Exports from `"expo-rtl/i18n"`

Subset: `RTLProvider`, `useRTL`, `useIsRTL`, `directionForLocale`, `detectDeviceLocale`, `buildFallbackChain`, `translate`, `interpolate`, `formatNumber`, `formatDate`, and all types.

### Exports from `"expo-rtl/nativewind"`

Side-effect import — registers `cssInterop` for all 22 components.

### Exports from `"expo-rtl/uniwind"`

Not a side-effect import — exports pre-wrapped, Uniwind-enabled versions of all 22 components (`View`, `Text`, `ScrollView`, etc.), each accepting `className` and the relevant `*ClassName` props. `Button` is re-exported unwrapped.

### Exports from `"expo-rtl/expo-ai"`

| Export | Type | Description |
|--------|------|-------------|
| `createExpoAITranslationLoader(options)` | Factory | Returns a `loadTranslations` function for `RTLProvider` |
| `useExpoAITranslationLocales(options)` | Hook | `{ locales, isChecking }`: the locales to show in a language picker |
| `useExpoAITranslationStatus()` | Hook | `{ status, progress, retry }`: [where the selected language's translation is](#showing-progress) |
| `useExpoAITranslationModel(options?)` | Hook | `{ status, progress, error, reason, canDownload, download }`: the state of the model and its [download](#downloading-the-model) |
| `getExpoAITranslationAvailability(locale)` | Utility | `Promise` of expo-ai's `ModelAvailability` for that locale. Never starts a download. On Android it only says whether the model is ready |
| `ExpoAITranslationOptions` | Type | [Options](#options) of the loader and `useExpoAITranslationLocales` |
| `ExpoAITranslationStatus`, `ExpoAITranslationStatusValue` | Type | Result and status of `useExpoAITranslationStatus` |
| `ExpoAITranslationModel`, `ExpoAITranslationModelOptions`, `ExpoAITranslationModelStatus` | Type | Result, options and status of `useExpoAITranslationModel` |

## License

MIT
