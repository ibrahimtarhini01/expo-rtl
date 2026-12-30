# expo-rtl

**RTL (right-to-left) support for Expo and React Native — per-component, no restart required.**

Switch your Expo or React Native app between English and Arabic, Hebrew or another RTL language while it is running. Text and layout change together, with no restart, no reload and no native code, so it also works in Expo Go. Unlike `I18nManager.forceRTL()`, expo-rtl flips layout **per component** using React context — so you can mix LTR and RTL in the same screen.

22 drop-in replacements for React Native components (`View`, `Text`, `FlatList`, `ScrollView`, etc.) that automatically flip styles, margins, padding, borders, transforms, and text direction. Works with **NativeWind** and **Uniwind** (Tailwind CSS for React Native) out of the box.

Includes a full **i18n system**: translations with interpolation and pluralization, locale auto-detection, AsyncStorage persistence, fallback chains (`ar-EG → ar → en`), async loading, and locale-aware `formatNumber` / `formatDate`.

## Demo

| Layout Flipping | i18n & Translations | RTL Animations |
|:---:|:---:|:---:|
| ![Layout Demo](demo-layout.gif) | ![i18n Demo](demo-i18n.gif) | ![Animation Demo](demo-animation.gif) |
| Styles, margins, and flex direction flip automatically | Switch locale live — Arabic, Hebrew, English | translateX and scaleX auto-negate in RTL |

## Do I need expo-rtl?

It depends on what has to change when the user picks another language:

| Your app | Use |
|---|---|
| Only left-to-right languages, such as English and French | A translation library such as i18next. Nothing has to flip, so nothing needs a restart |
| Arabic or Hebrew, and a reload on language change is fine | `I18nManager.forceRTL()` and `Updates.reloadAsync()` |
| Arabic or Hebrew without a restart, and every style already uses `start`/`end` | React Native's `direction` style on your root view may be enough. See what it leaves out below |
| Arabic or Hebrew without a restart, with `left`/`right` styles, horizontal lists, directional icons or animations | **expo-rtl** |
| LTR and RTL sections on the same screen | **expo-rtl** |
| Native views or third-party components have to flip too | A native module such as [react-native-live-direction](https://www.npmjs.com/package/react-native-live-direction) or [react-native-rtl](https://www.npmjs.com/package/react-native-rtl). Both need a development build |

The cost of expo-rtl is that you import `View`, `Text` and the other components from `expo-rtl` instead of `react-native`. Components that don't come from expo-rtl don't flip unless you [wrap them](#adding-rtl-support-to-custom-components).

### expo-rtl compared with the `direction` style

`<View style={{ direction: "rtl" }}>` also works without a restart, but it mirrors only part of the layout. This is what happened after switching a running app from English to Arabic:

| | `direction` style | `expo-rtl` |
|---|---|---|
| `flexDirection: "row"`, `alignItems` | Mirrored | Mirrored |
| `marginStart`, `paddingStart` | Mirrored | Mirrored |
| `marginLeft`, `paddingLeft`, `left` | Not mirrored | Mirrored |
| `borderLeftWidth`, `borderTopLeftRadius` | Not mirrored | Mirrored |
| `translateX` | Not mirrored | Mirrored |
| Arrow and chevron images | Not mirrored | Mirrored with the `flip` prop |
| Horizontal `ScrollView` and `FlatList` | Android opens at the wrong end | Opens at the first item |
| `TextInput` alignment | iOS stays on the left | Right |

Tested with expo-rtl 1.1.2, Expo SDK 58 and React Native 0.88, on an Android 15 phone and an iOS 27 simulator, both set to English.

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
```

### Supported versions

| | Supported |
|---|---|
| React Native | 0.72 or later |
| Expo SDK | 49 or later (tested on 58 and 59) |
| React | 18 or later |
| NativeWind | v4 (v5 is not supported yet) |
| Uniwind | 1.0 or later |

<a id="turn-off-react-natives-own-rtl"></a>

### Arabic and Hebrew phones (native RTL)

On a phone set to Arabic, Hebrew or another RTL language, React Native mirrors the whole app by itself (`I18nManager.isRTL` is `true`). expo-rtl detects this and lets React Native do the mirroring instead of flipping styles a second time. Components with another direction, such as an English UI on an Arabic phone or a `dir="ltr"` section, get React Native's `direction` style. There is nothing to configure, and switching language still needs no restart.

Up to 1.1.1 you had to turn React Native's own RTL off with `supportsRTL: false` on the `expo-localization` config plugin. That still works, and you can remove it.

Good to know:

- Plain `react-native` components outside any expo-rtl component follow the phone's language, not your app's. If you use many of them, keep native RTL off: `"plugins": [["expo-localization", { "supportsRTL": false }]]` in `app.json`, then rebuild. Without Expo, set `android:supportsRtl="false"` in `AndroidManifest.xml` and call `[[RCTI18nUtil sharedInstance] allowRTL:NO]` in your iOS app delegate.
- Give a horizontal list or `ScrollView` its padding in `contentContainerStyle`. React Native ignores the starting padding of its `style` in native RTL.
- `alignSelf` on a component whose `dir` differs from its parent's follows the parent's direction, as in CSS.
- `createRTLComponent` needs the wrapped component to apply its `style` prop. If it doesn't, pass `appliesStyle: false`.
- `flipStyle()` always flips. In your own components use `resolveStyle(style, direction)`, which handles native RTL.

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

## Using it with Expo Router, React Navigation and i18next

expo-rtl flips your screens. Navigators draw their own headers and back buttons, so give them the direction too. Don't also set `direction: "rtl"` on a root view: the layout would be mirrored twice.

### Expo Router and i18next

Keep i18next for your translations and pass its language to `RTLProvider`. `LocaleProvider` needs `expo-router` 57.0.28 or later.

```tsx
// app/_layout.tsx
import { LocaleProvider, Stack } from "expo-router";
import { RTLProvider, directionForLocale } from "expo-rtl";
import { useTranslation } from "react-i18next";
import "../i18n"; // your i18next setup

export default function RootLayout() {
  const { i18n } = useTranslation();

  return (
    <RTLProvider locale={i18n.language}>
      <LocaleProvider direction={directionForLocale(i18n.language)}>
        <Stack />
      </LocaleProvider>
    </RTLProvider>
  );
}
```

Call `i18n.changeLanguage("ar")` anywhere: the text, your screens, the header and the back button all switch together. With i18next in charge, use its `t()` and `changeLanguage()` instead of `t()` and `setLocale()` from `useRTL()`.

### React Navigation

`NavigationContainer` takes the same direction. This example uses expo-rtl's own translations:

```tsx
import { NavigationContainer } from "@react-navigation/native";
import { RTLProvider, useDirection } from "expo-rtl";

function Navigation() {
  const direction = useDirection();

  return (
    <NavigationContainer direction={direction}>
      <RootStack /> {/* your navigator */}
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <RTLProvider defaultLocale="en" persistLocale translations={translations}>
      <Navigation />
    </RTLProvider>
  );
}
```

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

A `transform` in the image's `style` is kept and mirrored with it.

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

Horizontal scroll components automatically start from the correct side in RTL. `contentContainerStyle` is also flipped. A `FlatList` grid (`numColumns`) fills each row from the right.

In RTL, a horizontal `ScrollView` lays its content out right to left and opens scrolled to the right-hand end, so the first item is visible. It stays there while the content loads or grows, until the user scrolls, and moves to the new start when the direction changes at runtime. Pass `contentOffset` to choose the starting position yourself. Scroll offsets (`scrollTo`, `onScroll`) are still measured from the left.

## Automatic Style Flipping for RTL

When direction is RTL, these style properties are automatically transformed:

| Category | What flips |
|----------|-----------|
| **Physical properties** | `marginLeft` ↔ `marginRight`, `paddingLeft` ↔ `paddingRight`, `borderLeftWidth` ↔ `borderRightWidth`, `borderLeftColor` ↔ `borderRightColor`, `left` ↔ `right` |
| **Logical properties** | `marginStart` ↔ `marginEnd`, `paddingStart` ↔ `paddingEnd`, `borderStartWidth` ↔ `borderEndWidth`, `borderStartColor` ↔ `borderEndColor`, `start` ↔ `end`, `marginInlineStart` ↔ `marginInlineEnd`, `paddingInlineStart` ↔ `paddingInlineEnd`, `insetInlineStart` ↔ `insetInlineEnd` |
| **Border radius (physical)** | `borderTopLeftRadius` ↔ `borderTopRightRadius`, `borderBottomLeftRadius` ↔ `borderBottomRightRadius` |
| **Border radius (logical)** | `borderTopStartRadius` ↔ `borderTopEndRadius`, `borderBottomStartRadius` ↔ `borderBottomEndRadius`, `borderStartStartRadius` ↔ `borderStartEndRadius`, `borderEndStartRadius` ↔ `borderEndEndRadius` |
| **Values** | `flexDirection: "row"` ↔ `"row-reverse"`, `textAlign: "left"` ↔ `"right"` / `"start"` ↔ `"end"` |
| **Alignment** | `alignItems`/`alignSelf`: `"flex-start"` ↔ `"flex-end"` (only in vertical layouts) |
| **Transforms** | `translateX` and `scaleX` are negated (supports `Animated.Value`) |
| **Text defaults** | Text and TextInput get direction-aware `textAlign` and `writingDirection` automatically |

> **Note on logical properties:** React Native resolves `marginStart`/`marginEnd` etc. from the direction it lays the view out in (`I18nManager`, or a `direction` style), and doesn't know the direction expo-rtl gives a component. So these properties are swapped by expo-rtl to ensure correct behavior in per-component RTL mode. This is important for NativeWind classes like `ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`.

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
  isRTL,                  // true when direction is "rtl"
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

## License

MIT
