import { StyleSheet } from "react-native";

/**
 * Mirrors an image horizontally, for the `flip` prop in RTL.
 *
 * The mirror goes first and is followed by the transform the app wrote, not the
 * RTL-flipped one: mirroring the finished image already turns a `translateX` or
 * a `rotate` the other way, so flipping them too would cancel out.
 * @internal
 */
export function mirrorImageStyle(style: unknown, resolvedStyle: unknown): any {
  const transform = (StyleSheet.flatten(style as any) as any)?.transform;
  return {
    ...(resolvedStyle as object | undefined),
    transform:
      typeof transform === "string"
        ? `scaleX(-1) ${transform}`
        : [{ scaleX: -1 }, ...(Array.isArray(transform) ? transform : [])],
  };
}
