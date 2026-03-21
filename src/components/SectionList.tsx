import React from "react";
import {
  SectionList as RNSectionList,
  type SectionListProps,
} from "react-native";
import { DirectionProvider, useDirection } from "../context/DirectionContext";
import { resolveStyle } from "../transform/resolveStyle";
import type { Direction, DirectionProp } from "../types";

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

  const parentDirection = useDirection();
  const direction: Direction = dir
    ? dir === "auto"
      ? parentDirection
      : dir
    : parentDirection;

  const shouldFlip = !noFlip && direction === "rtl";
  const effectiveDirection: Direction = shouldFlip ? "rtl" : "ltr";
  const isRTLHorizontal = horizontal && shouldFlip;

  // For RTL horizontal, toggle the inverted prop to reverse scroll direction
  const effectiveInverted = isRTLHorizontal ? !inverted : inverted;

  const resolvedStyle = resolveStyle(style, effectiveDirection);
  const resolvedContentStyle = resolveStyle(contentContainerStyle, effectiveDirection);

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
