import { getEffectiveInverted } from "../utils/getEffectiveInverted";
import { resolveMirroredStyle } from "../transform/resolveMirroredStyle";
import { resolveStyle } from "../transform/resolveStyle";
import { useRTLDirection } from "./useRTLDirection";

/**
 * Turns the props of an RTL FlatList, SectionList or VirtualizedList into props
 * for the React Native one.
 *
 * A horizontal list in RTL toggles `inverted`, which mirrors the whole list so
 * that it starts at the right-hand end. That already moves its content's left
 * padding to the right, so contentContainerStyle must not be flipped as well.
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

  const { direction, shouldFlip, effectiveDirection } = useRTLDirection(dir, noFlip);
  const isMirrored = !!rest.horizontal && shouldFlip;
  const resolveEdge = (edgeStyle: any) =>
    isMirrored
      ? resolveMirroredStyle(edgeStyle, "own")
      : resolveStyle(edgeStyle, effectiveDirection);

  const listProps: any = {
    ...rest,
    inverted: getEffectiveInverted(inverted, isMirrored),
    style: isMirrored
      ? resolveMirroredStyle(style, "placement")
      : resolveStyle(style, effectiveDirection),
    contentContainerStyle: resolveStyle(
      contentContainerStyle,
      isMirrored ? "ltr" : effectiveDirection
    ),
    ListHeaderComponentStyle: resolveEdge(ListHeaderComponentStyle),
    ListFooterComponentStyle: resolveEdge(ListFooterComponentStyle),
  };

  return { listProps, direction, shouldFlip, effectiveDirection };
}
