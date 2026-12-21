import { StyleSheet } from "react-native";
import type { StyleProp, ViewStyle } from "react-native";
import type { Direction } from "../types";
import { flipStyle } from "./flipStyle";

/**
 * Flattens a style prop and flips it if direction is RTL.
 * Returns the flattened style as-is for LTR (no-op).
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
    const styleFn = styleProp as (...args: unknown[]) => StyleProp<ViewStyle>;
    return ((...args: unknown[]) =>
      resolveStyle(styleFn(...args), direction)) as unknown as ViewStyle;
  }

  const flat = StyleSheet.flatten(styleProp) as any;
  if (flat == null || direction === "ltr") return flat ?? undefined;

  return flipStyle(flat);
}
