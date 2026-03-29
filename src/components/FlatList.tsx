import React from "react";
import {
  FlatList as RNFlatList,
  type FlatListProps,
} from "react-native";
import { DirectionProvider } from "../context/DirectionContext";
import { useRTLDirection } from "../hooks/useRTLDirection";
import { getEffectiveInverted } from "../utils/getEffectiveInverted";
import { resolveStyle } from "../transform/resolveStyle";
import type { DirectionProp } from "../types";

type Props<T> = FlatListProps<T> & { dir?: DirectionProp; noFlip?: boolean; className?: string };

function FlatListInner<T>(props: Props<T>, forwardedRef: React.Ref<RNFlatList<T>>) {
  // Strip all custom props so they never reach the native component
  const {
    dir,
    noFlip,
    style,
    contentContainerStyle,
    columnWrapperStyle,
    horizontal,
    inverted,
    ...rest
  } = props as any;

  const { direction, shouldFlip, effectiveDirection } = useRTLDirection(dir, noFlip);
  const isRTLHorizontal = horizontal && shouldFlip;

  // For RTL horizontal, toggle the inverted prop to reverse scroll direction
  const effectiveInverted = getEffectiveInverted(inverted, isRTLHorizontal);

  const resolvedStyle = resolveStyle(style, effectiveDirection);
  const resolvedContentStyle = resolveStyle(contentContainerStyle, effectiveDirection);
  const resolvedColumnStyle = resolveStyle(columnWrapperStyle, effectiveDirection);

  const element = React.createElement(RNFlatList, {
    ...rest,
    horizontal,
    inverted: effectiveInverted,
    style: resolvedStyle,
    contentContainerStyle: resolvedContentStyle,
    columnWrapperStyle: resolvedColumnStyle,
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

export const FlatList = React.forwardRef(FlatListInner) as <T>(
  props: Props<T> & React.RefAttributes<RNFlatList<T>>
) => React.ReactElement | null;

(FlatList as any).displayName = "RTL(FlatList)";
