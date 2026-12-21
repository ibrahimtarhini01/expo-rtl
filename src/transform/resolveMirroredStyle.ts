import { StyleSheet } from "react-native";
import type { StyleProp, ViewStyle } from "react-native";
import { flipStyle } from "./flipStyle";

/** Styles that place a view in its parent. The rest style the view itself. */
const PLACEMENT = new Set([
  "marginLeft",
  "marginRight",
  "marginStart",
  "marginEnd",
  "marginInlineStart",
  "marginInlineEnd",
  "left",
  "right",
  "start",
  "end",
  "insetInlineStart",
  "insetInlineEnd",
  "alignSelf",
]);

/**
 * Flips only one half of a style, for the views of a horizontal list in RTL.
 *
 * React Native mirrors such a list with `scaleX: -1`, then mirrors each cell,
 * the header and the footer back so that they read normally. So:
 * - on the list itself, padding, borders and corners are mirrored already and
 *   only its placement on the screen needs flipping (`"placement"`)
 * - on the header and footer it is the other way round (`"own"`)
 * @internal
 */
export function resolveMirroredStyle(
  styleProp: StyleProp<ViewStyle> | undefined,
  flip: "placement" | "own"
): ViewStyle | undefined {
  const flat = StyleSheet.flatten(styleProp) as Record<string, unknown> | undefined;
  if (flat == null) return undefined;

  const flipped: Record<string, unknown> = {};
  const kept: Record<string, unknown> = {};
  for (const key in flat) {
    const isFlipped = PLACEMENT.has(key) === (flip === "placement");
    (isFlipped ? flipped : kept)[key] = flat[key];
  }
  return { ...kept, ...flipStyle(flipped as any) };
}
