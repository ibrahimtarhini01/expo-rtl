/**
 * Uniwind integration for expo-rtl.
 *
 * Uniwind (https://uniwind.dev) has no global registration API like
 * NativeWind's `cssInterop()`. Third-party components must instead be
 * wrapped individually with `withUniwind()` from the "uniwind" package so
 * they accept a `className` prop. Because of that, this entry point exports
 * pre-wrapped, Uniwind-enabled versions of all expo-rtl components — it is
 * NOT a side-effect import like `expo-rtl/nativewind`. Import components
 * from here instead of the main `expo-rtl` package:
 *
 *   import { View, Text, ScrollView } from "expo-rtl/uniwind";
 *
 *   function Card() {
 *     return (
 *       <View className="flex-row p-4 ms-2">
 *         <Text className="text-start text-lg">Hello</Text>
 *       </View>
 *     );
 *   }
 *
 * `className` (and e.g. `contentContainerClassName`, `columnWrapperClassName`,
 * `imageClassName`) resolve to `style`-ish props via Uniwind's automatic
 * mapping (any prop named `className` or ending in `ClassName` is picked up
 * at runtime — see withUniwind's auto mode), and are then flipped for RTL by
 * the wrapped expo-rtl component exactly like inline styles.
 *
 * Why not just `cssInterop`-style registration + the plain `expo-rtl`
 * components? Uniwind's Metro resolver globally redirects
 * `import ... from "react-native"` to its own patched components, so that
 * *every* import of e.g. `ScrollView` — including the one inside expo-rtl's
 * own `src/components/ScrollView.tsx` — resolves to a version that already
 * understands `className` on its own. If a raw `className` prop were
 * forwarded through an expo-rtl component unchanged, Uniwind's patched
 * underlying primitive would resolve it a SECOND time, producing an
 * *unflipped* style. Worse, for swapped logical properties (e.g. `ms-4` ->
 * `marginStart` in LTR, `marginEnd` in RTL) the two resolutions don't even
 * collide on the same key, so both would apply simultaneously instead of one
 * replacing the other. To prevent this, every wrapper below strips
 * `className`/`*ClassName` props before they reach the underlying expo-rtl
 * component — only the already-resolved `style`-ish props continue
 * downstream.
 */

import * as React from "react";
import { withUniwind } from "uniwind";
import type {
  FlatList as RNFlatList,
  FlatListProps as RNFlatListProps,
  SectionList as RNSectionList,
  SectionListProps as RNSectionListProps,
} from "react-native";

import { View as RTLView } from "../components/View";
import { Text as RTLText } from "../components/Text";
import { TextInput as RTLTextInput } from "../components/TextInput";
import { ScrollView as RTLScrollView } from "../components/ScrollView";
import { VirtualizedList as RTLVirtualizedList } from "../components/VirtualizedList";
import { Pressable as RTLPressable } from "../components/Pressable";
import { TouchableOpacity as RTLTouchableOpacity } from "../components/TouchableOpacity";
import { TouchableHighlight as RTLTouchableHighlight } from "../components/TouchableHighlight";
import { TouchableWithoutFeedback as RTLTouchableWithoutFeedback } from "../components/TouchableWithoutFeedback";
import { TouchableNativeFeedback as RTLTouchableNativeFeedback } from "../components/TouchableNativeFeedback";
import { Image as RTLImage } from "../components/Image";
import { ImageBackground as RTLImageBackground } from "../components/ImageBackground";
import { SafeAreaView as RTLSafeAreaView } from "../components/SafeAreaView";
import { KeyboardAvoidingView as RTLKeyboardAvoidingView } from "../components/KeyboardAvoidingView";
import { Modal as RTLModal } from "../components/Modal";
import { Switch as RTLSwitch } from "../components/Switch";
import { ActivityIndicator as RTLActivityIndicator } from "../components/ActivityIndicator";
import { DrawerLayoutAndroid as RTLDrawerLayoutAndroid } from "../components/DrawerLayoutAndroid";
import { RefreshControl as RTLRefreshControl } from "../components/RefreshControl";
import { FlatList as RTLFlatList } from "../components/FlatList";
import { SectionList as RTLSectionList } from "../components/SectionList";
import type { DirectionProp } from "../types";

// Button has no `style` prop on the underlying RN component, so there is
// nothing for Uniwind to resolve. Re-export it unwrapped for a consistent
// import surface (`import { Button } from "expo-rtl/uniwind"` still works).
export { Button } from "../components/Button";

/**
 * Removes `className` and any `*ClassName` prop from a props object.
 *
 * Uniwind's `withUniwind()` HOC resolves these into `style`-ish props but
 * does not strip the originals before forwarding — see the file header for
 * why leaving them in place is unsafe here.
 */
function omitClassNameProps<T extends Record<string, unknown>>(props: T): T {
  const rest: Record<string, unknown> = {};
  for (const key in props) {
    if (key === "className" || key.endsWith("ClassName")) continue;
    rest[key] = props[key];
  }
  return rest as T;
}

/**
 * Type of what `withRTLUniwind(C)` returns: `withUniwind`'s own return type
 * for C. Every export below is annotated with it so the generated `.d.ts`
 * spells the type this way. Left to inference, tsc expands the props of the
 * wrapped component, and with RN's generated strict types (the default from
 * RN 0.87) that expansion reaches internal RN types it cannot import (TS2742).
 */
type RTLUniwindComponent<C extends React.ComponentType<any>> = ReturnType<
  typeof withUniwind<C>
>;

/**
 * Wraps an expo-rtl component with Uniwind's `withUniwind()` (auto mapping
 * mode — resolves `className`/`contentContainerClassName`/`imageClassName`/
 * etc. based on naming convention alone, no per-component config needed),
 * and strips the raw class-name props before they reach the expo-rtl
 * component itself.
 */
function withRTLUniwind<C extends React.ComponentType<any>>(
  Component: C
): RTLUniwindComponent<C> {
  const Inner = (props: React.ComponentPropsWithRef<C>) =>
    React.createElement(
      Component,
      omitClassNameProps(props as Record<string, unknown>) as any
    );
  Inner.displayName = `UniwindStrip(${
    (Component as any).displayName || (Component as any).name || "Component"
  })`;
  return withUniwind(Inner);
}

export const View: RTLUniwindComponent<typeof RTLView> =
  withRTLUniwind(RTLView);
export const Text: RTLUniwindComponent<typeof RTLText> =
  withRTLUniwind(RTLText);
export const TextInput: RTLUniwindComponent<typeof RTLTextInput> =
  withRTLUniwind(RTLTextInput);
export const ScrollView: RTLUniwindComponent<typeof RTLScrollView> =
  withRTLUniwind(RTLScrollView);
export const VirtualizedList: RTLUniwindComponent<typeof RTLVirtualizedList> =
  withRTLUniwind(RTLVirtualizedList);
export const Pressable: RTLUniwindComponent<typeof RTLPressable> =
  withRTLUniwind(RTLPressable);
export const TouchableOpacity: RTLUniwindComponent<typeof RTLTouchableOpacity> =
  withRTLUniwind(RTLTouchableOpacity);
export const TouchableHighlight: RTLUniwindComponent<typeof RTLTouchableHighlight> =
  withRTLUniwind(RTLTouchableHighlight);
export const TouchableWithoutFeedback: RTLUniwindComponent<typeof RTLTouchableWithoutFeedback> =
  withRTLUniwind(RTLTouchableWithoutFeedback);
export const TouchableNativeFeedback: RTLUniwindComponent<typeof RTLTouchableNativeFeedback> =
  withRTLUniwind(RTLTouchableNativeFeedback);
// imageClassName -> imageStyle is picked up automatically by withUniwind's
// auto mapping (any `*ClassName` prop resolves to the matching `*Style`
// prop) — no extra config needed, unlike the nativewind/interop.ts entry
// which only maps `className` for ImageBackground.
export const Image: RTLUniwindComponent<typeof RTLImage> =
  withRTLUniwind(RTLImage);
export const ImageBackground: RTLUniwindComponent<typeof RTLImageBackground> =
  withRTLUniwind(RTLImageBackground);
export const SafeAreaView: RTLUniwindComponent<typeof RTLSafeAreaView> =
  withRTLUniwind(RTLSafeAreaView);
export const KeyboardAvoidingView: RTLUniwindComponent<typeof RTLKeyboardAvoidingView> =
  withRTLUniwind(RTLKeyboardAvoidingView);
export const Modal: RTLUniwindComponent<typeof RTLModal> =
  withRTLUniwind(RTLModal);
export const Switch: RTLUniwindComponent<typeof RTLSwitch> =
  withRTLUniwind(RTLSwitch);
export const ActivityIndicator: RTLUniwindComponent<typeof RTLActivityIndicator> =
  withRTLUniwind(RTLActivityIndicator);
export const DrawerLayoutAndroid: RTLUniwindComponent<typeof RTLDrawerLayoutAndroid> =
  withRTLUniwind(RTLDrawerLayoutAndroid);
export const RefreshControl: RTLUniwindComponent<typeof RTLRefreshControl> =
  withRTLUniwind(RTLRefreshControl);

// FlatList and SectionList are generic (`<T>`) components implemented as
// hand-typed `forwardRef` casts rather than via `createRTLComponent`, so
// they can't flow through `withRTLUniwind`'s `React.ComponentType<any>`
// constraint without losing their item-type generic. Wrap them at runtime
// the same way, then re-assert the original generic call signature plus the
// extra `*ClassName` props by hand.

type FlatListUniwindProps<T> = RNFlatListProps<T> & {
  dir?: DirectionProp;
  noFlip?: boolean;
  className?: string;
  contentContainerClassName?: string;
  columnWrapperClassName?: string;
};

const FlatListUniwind = withUniwind((props: any) =>
  React.createElement(RTLFlatList as any, omitClassNameProps(props))
);

export const FlatList = FlatListUniwind as <T>(
  props: FlatListUniwindProps<T> & React.RefAttributes<RNFlatList<T>>
) => React.ReactElement | null;

type SectionListUniwindProps<T> = RNSectionListProps<T> & {
  dir?: DirectionProp;
  noFlip?: boolean;
  className?: string;
  contentContainerClassName?: string;
};

const SectionListUniwind = withUniwind((props: any) =>
  React.createElement(RTLSectionList as any, omitClassNameProps(props))
);

export const SectionList = SectionListUniwind as <T>(
  props: SectionListUniwindProps<T> & React.RefAttributes<RNSectionList<T>>
) => React.ReactElement | null;
