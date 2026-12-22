import { StyleSheet } from "react-native";
import { getEffectiveInverted } from "../utils/getEffectiveInverted";
import { resolveMirroredStyle } from "../transform/resolveMirroredStyle";
import { resolveComponentStyle, resolveInnerStyle } from "../transform/resolveStyle";
import { useRTLDirection } from "./useRTLDirection";

/**
 * Turns the props of an RTL FlatList, SectionList or VirtualizedList into props
 * for the React Native one.
 *
 * A horizontal list whose direction is not the one React Native lays it out in
 * (RTL, or LTR in native RTL) toggles `inverted`, which mirrors the whole list so
 * that it starts at the other end. That already moves its content's left padding
 * to the right, so contentContainerStyle must not be flipped as well.
 * @internal
 */
export function useRTLListProps(props: any) {
  // Strip all custom props so they never reach the native component
  const {
    dir,
    noFlip,
    style,
    contentContainerStyle,
    ListHeaderComponentStyle,
    ListFooterComponentStyle,
    inverted,
    ...rest
  } = props;

  const { direction, shouldFlip, effectiveDirection, layout } = useRTLDirection(
    dir,
    noFlip,
    !!rest.horizontal
  );
  const isMirrored = !!rest.horizontal && effectiveDirection !== (layout?.own ?? "ltr");
  const resolveEdge = (edgeStyle: any) =>
    isMirrored
      ? resolveInnerStyle(resolveMirroredStyle(edgeStyle, "own"), "ltr", layout)
      : resolveInnerStyle(edgeStyle, effectiveDirection, layout);

  const resolveOwn = () => {
    if (!isMirrored) return resolveComponentStyle(style, effectiveDirection, layout);
    if (!layout) return resolveMirroredStyle(style, "placement");

    // A transform replaces the one React Native mirrors the list with, so it has
    // to include the mirror. layoutStyle can add one to place the list.
    const { transform, ...own } = (StyleSheet.flatten(style) ?? {}) as any;
    const resolved: any = resolveComponentStyle(resolveMirroredStyle(own, "placement"), "ltr", layout);
    const transforms = [...(resolved?.transform ?? []), ...(Array.isArray(transform) ? transform : [])];
    return transforms.length > 0
      ? { ...resolved, transform: [...transforms, { scaleX: -1 }] }
      : resolved;
  };

  const listProps: any = {
    ...rest,
    inverted: getEffectiveInverted(inverted, isMirrored),
    style: resolveOwn(),
    contentContainerStyle: resolveInnerStyle(
      contentContainerStyle,
      isMirrored ? "ltr" : effectiveDirection,
      layout
    ),
    ListHeaderComponentStyle: resolveEdge(ListHeaderComponentStyle),
    ListFooterComponentStyle: resolveEdge(ListFooterComponentStyle),
  };

  return { listProps, direction, shouldFlip, effectiveDirection, layout };
}
