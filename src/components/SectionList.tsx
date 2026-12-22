import React from "react";
import {
  SectionList as RNSectionList,
  type SectionListProps,
} from "react-native";
import { provideDirection, useRTLDirection } from "../hooks/useRTLDirection";
import { getEffectiveInverted } from "../utils/getEffectiveInverted";
import { resolveComponentStyle, resolveInnerStyle } from "../transform/resolveStyle";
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

  const { direction, effectiveDirection, layout } = useRTLDirection(dir, noFlip, !!horizontal);

  // Horizontal against the direction React Native lays the list out in (RTL, or LTR in
  // native RTL): toggle the inverted prop to reverse scroll direction
  const isReversed = !!horizontal && effectiveDirection !== (layout?.own ?? "ltr");
  const effectiveInverted = getEffectiveInverted(inverted, isReversed);

  const resolvedStyle = resolveComponentStyle(style, effectiveDirection, layout);
  const resolvedContentStyle = resolveInnerStyle(contentContainerStyle, effectiveDirection, layout);

  const element = React.createElement(RNSectionList, {
    ...rest,
    horizontal,
    inverted: effectiveInverted,
    style: resolvedStyle,
    contentContainerStyle: resolvedContentStyle,
    ref: forwardedRef,
  });

  return provideDirection(element, dir, direction, layout);
}

export const SectionList = React.forwardRef(SectionListInner) as <T>(
  props: Props<T> & React.RefAttributes<RNSectionList<T>>
) => React.ReactElement | null;

(SectionList as any).displayName = "RTL(SectionList)";
