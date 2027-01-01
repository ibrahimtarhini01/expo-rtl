import { StyleSheet } from "react-native";
import type { StyleProp, ViewStyle } from "react-native";
import type { Direction } from "../types";
import { flipStyle } from "./flipStyle";
import { getNativeDirection, layoutStyle, type NativeLayout } from "./nativeLayout";

/**
 * Flattens a style prop and makes it render in `direction`.
 *
 * - React Native laying out LTR: flips the style if direction is RTL, and
 *   returns it as-is for LTR.
 * - React Native laying out RTL (`I18nManager.isRTL`): sets the `direction`
 *   style instead, because React Native then mirrors the style itself.
 *
 * A function style, such as Pressable's `({ pressed }) => style`, becomes a
 * function that resolves its result the same way. `false`, `null` and `""`
 * (from `condition && style`) resolve to `undefined`, as in React Native.
 */
export function resolveStyle(
  styleProp: StyleProp<ViewStyle> | undefined,
  direction: Direction
): ViewStyle | undefined {
  if (typeof styleProp === "function") {
    return mapStyleFunction(styleProp, (style) => resolveStyle(style, direction));
  }
  if (getNativeDirection() === "ltr") return resolveComponentStyle(styleProp, direction, null);
  if (StyleSheet.flatten(styleProp) == null) return undefined;

  // The parent's direction is unknown here; assume it is the same.
  const style = resolveComponentStyle(styleProp, direction, { own: direction, parent: direction });
  return { ...style, direction };
}

function mapStyleFunction(
  styleFn: unknown,
  resolve: (style: StyleProp<ViewStyle>) => ViewStyle | undefined
): ViewStyle {
  return ((...args: unknown[]) =>
    resolve((styleFn as (...args: unknown[]) => any)(...args))) as unknown as ViewStyle;
}

/**
 * `resolveStyle` for expo-rtl's own components, which know the direction their
 * parent is laid out in (`layout`, null when React Native lays out LTR).
 * @internal
 */
export function resolveComponentStyle(
  styleProp: StyleProp<ViewStyle> | undefined,
  direction: Direction,
  layout: NativeLayout | null,
  physicalTextAlign?: boolean
): ViewStyle | undefined {
  if (typeof styleProp === "function") {
    return mapStyleFunction(styleProp, (style) =>
      resolveComponentStyle(style, direction, layout, physicalTextAlign)
    );
  }

  // On web, flattening no style gives {}, which FlatList rejects as columnWrapperStyle
  const flat = (styleProp ? StyleSheet.flatten(styleProp) ?? undefined : undefined) as any;
  if (layout) return layoutStyle(flat, layout, physicalTextAlign) as ViewStyle | undefined;
  return flat && direction === "rtl" ? flipStyle(flat) : flat;
}

/**
 * For styles of a view inside the component, such as `contentContainerStyle`.
 * @internal
 */
export function resolveInnerStyle(
  styleProp: StyleProp<ViewStyle> | undefined,
  direction: Direction,
  layout: NativeLayout | null
): ViewStyle | undefined {
  return resolveComponentStyle(
    styleProp,
    direction,
    layout && { own: layout.own, parent: layout.own }
  );
}
