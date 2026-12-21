import React from "react";
import {
  SectionList as RNSectionList,
  type SectionListProps,
} from "react-native";
import { DirectionProvider } from "../context/DirectionContext";
import { useRTLDirection } from "../hooks/useRTLDirection";
import { getEffectiveInverted } from "../utils/getEffectiveInverted";
import { resolveStyle } from "../transform/resolveStyle";
import type { DirectionProp } from "../types";

type Props<T> = SectionListProps<T> & { dir?: DirectionProp; noFlip?: boolean; className?: string };

function SectionListInner<T>(props: Props<T>, forwardedRef: React.Ref<RNSectionList<T>>) {
  // Strip all custom props so they never reach the native component
  const {
    dir,
    noFlip,
    style,
    contentContainerStyle,
    horizontal,
    inverted,
    ...rest
  } = props as any;

  const { direction, shouldFlip, effectiveDirection } = useRTLDirection(dir, noFlip);
  const isRTLHorizontal = horizontal && shouldFlip;

  // For RTL horizontal, toggle the inverted prop to reverse scroll direction
  const effectiveInverted = getEffectiveInverted(inverted, isRTLHorizontal);

  const resolvedStyle = resolveStyle(style, effectiveDirection);
  // A horizontal list in RTL is mirrored as a whole by `inverted`, which already
  // moves its content's left padding to the right. Flipping here would undo that.
  const resolvedContentStyle = resolveStyle(
    contentContainerStyle,
    isRTLHorizontal ? "ltr" : effectiveDirection
  );

  const element = React.createElement(RNSectionList, {
    ...rest,
    horizontal,
    inverted: effectiveInverted,
    style: resolvedStyle,
    contentContainerStyle: resolvedContentStyle,
    ref: forwardedRef,
  });

  if (dir) {
    return React.createElement(DirectionProvider, {
      dir: direction,
      children: element,
    });
  }

  return element;
}

export const SectionList = React.forwardRef(SectionListInner) as <T>(
  props: Props<T> & React.RefAttributes<RNSectionList<T>>
) => React.ReactElement | null;

(SectionList as any).displayName = "RTL(SectionList)";
