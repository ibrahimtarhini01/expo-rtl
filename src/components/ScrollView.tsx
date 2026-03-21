import React, { useCallback, useRef } from "react";
import {
  ScrollView as RNScrollView,
  type ScrollViewProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { DirectionProvider, useDirection } from "../context/DirectionContext";
import { resolveStyle } from "../transform/resolveStyle";
import type { Direction, DirectionProp } from "../types";

type Props = ScrollViewProps & { dir?: DirectionProp; noFlip?: boolean; className?: string };

export const ScrollView = React.forwardRef<RNScrollView, Props>(
  (props, forwardedRef) => {
    // Strip all custom props so they never reach the native component
    const { dir, noFlip, style, contentContainerStyle, horizontal, ...rest } =
      props as any;

    const parentDirection = useDirection();
    const direction: Direction = dir
      ? dir === "auto"
        ? parentDirection
        : dir
      : parentDirection;

    const shouldFlip = !noFlip && direction === "rtl";
    const effectiveDirection: Direction = shouldFlip ? "rtl" : "ltr";
    const isRTLHorizontal = horizontal && shouldFlip;

    const resolvedStyle = resolveStyle(style, effectiveDirection);
    const resolvedContentStyle = resolveStyle(contentContainerStyle, effectiveDirection);

    // For RTL horizontal, reverse content direction so items render right-to-left
    const finalContentStyle: StyleProp<ViewStyle> = isRTLHorizontal
      ? [resolvedContentStyle, { flexDirection: "row-reverse" }]
      : resolvedContentStyle;

    const element = React.createElement(RNScrollView, {
      ...rest,
      horizontal,
      style: resolvedStyle,
      contentContainerStyle: finalContentStyle,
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
);

ScrollView.displayName = "RTL(ScrollView)";
