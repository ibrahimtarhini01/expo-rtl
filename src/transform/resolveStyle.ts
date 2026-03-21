import { StyleSheet } from "react-native";
import type { StyleProp, ViewStyle } from "react-native";
import type { Direction } from "../types";
import { flipStyle } from "./flipStyle";

/**
 * Flattens a style prop and flips it if direction is RTL.
 * Returns the flattened style as-is for LTR (no-op).
 */
export function resolveStyle(
  styleProp: StyleProp<ViewStyle> | undefined,
  direction: Direction
): ViewStyle | undefined {
  if (styleProp == null) return undefined;

  const flat = StyleSheet.flatten(styleProp) as any;
  if (direction === "ltr") return flat;

  return flipStyle(flat);
}
