import { StyleSheet } from "react-native";

/**
 * Mirrors an image horizontally, for the `flip` prop in RTL.
 *
 * The mirror goes first and is followed by the transform the app wrote, not the
 * RTL-flipped one: mirroring the finished image already turns a `translateX` or
 * a `rotate` the other way, so flipping them too would cancel out.
 *
 * `resolve` makes the rest of the style render in the image's direction. In
 * native RTL it can return a `transform` of its own, which moves the image to
 * its place (see `nativeLayout.ts`) and so goes before the mirror.
 * @internal
 */
export function mirrorImageStyle(style: unknown, resolve: (style: any) => any): any {
  const { transform, ...rest } = (StyleSheet.flatten(style as any) ?? {}) as any;
  const resolved = resolve(rest);
  const placement: Array<{ translateX: number }> = resolved?.transform ?? [];
  return {
    ...resolved,
    transform:
      typeof transform === "string"
        ? [...placement.map((t) => `translateX(${t.translateX}px)`), "scaleX(-1)", transform].join(" ")
        : [...placement, { scaleX: -1 }, ...(Array.isArray(transform) ? transform : [])],
  };
}
