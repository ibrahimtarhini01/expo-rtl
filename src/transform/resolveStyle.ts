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
 */
export function resolveStyle(
  styleProp: StyleProp<ViewStyle> | undefined,
  direction: Direction
): ViewStyle | undefined {
  if (styleProp == null) return undefined;
  if (getNativeDirection() === "ltr") return resolveComponentStyle(styleProp, direction, null);

  // The parent's direction is unknown here; assume it is the same.
  const style = resolveComponentStyle(styleProp, direction, { own: direction, parent: direction });
  return { ...style, direction };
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
  if (!layout) {
    if (styleProp == null) return undefined;
    const flat = StyleSheet.flatten(styleProp) as any;
    return direction === "ltr" ? flat : flipStyle(flat);
  }

  let style = StyleSheet.flatten(styleProp) as any;
  // Laid out against its own direction (horizontal lists): mirror it by hand
  if (style && direction !== layout.own) style = flipStyle(style);
  return layoutStyle(style, layout, physicalTextAlign) as ViewStyle | undefined;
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
