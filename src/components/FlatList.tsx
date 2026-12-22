import React from "react";
import {
  FlatList as RNFlatList,
  type FlatListProps,
} from "react-native";
import { provideDirection, useRTLDirection } from "../hooks/useRTLDirection";
import { getEffectiveInverted } from "../utils/getEffectiveInverted";
import { resolveComponentStyle, resolveInnerStyle } from "../transform/resolveStyle";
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

  const { direction, effectiveDirection, layout } = useRTLDirection(dir, noFlip, !!horizontal);

  // Horizontal against the direction React Native lays the list out in (RTL, or LTR in
  // native RTL): toggle the inverted prop to reverse scroll direction
  const isReversed = !!horizontal && effectiveDirection !== (layout?.own ?? "ltr");
  const effectiveInverted = getEffectiveInverted(inverted, isReversed);

  const resolvedStyle = resolveComponentStyle(style, effectiveDirection, layout);
  const resolvedContentStyle = resolveInnerStyle(contentContainerStyle, effectiveDirection, layout);
  const resolvedColumnStyle = resolveInnerStyle(columnWrapperStyle, effectiveDirection, layout);

  const element = React.createElement(RNFlatList, {
    ...rest,
    horizontal,
    inverted: effectiveInverted,
    style: resolvedStyle,
    contentContainerStyle: resolvedContentStyle,
    columnWrapperStyle: resolvedColumnStyle,
    ref: forwardedRef,
  });

  return provideDirection(element, dir, direction, layout);
}

export const FlatList = React.forwardRef(FlatListInner) as <T>(
  props: Props<T> & React.RefAttributes<RNFlatList<T>>
) => React.ReactElement | null;

(FlatList as any).displayName = "RTL(FlatList)";
