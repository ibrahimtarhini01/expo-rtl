import React from "react";
import {
  DrawerLayoutAndroid as RNDrawerLayoutAndroid,
  type DrawerLayoutAndroidProps,
} from "react-native";
import { DirectionProvider, useDirection } from "../context/DirectionContext";
import { resolveStyle } from "../transform/resolveStyle";
import type { Direction, DirectionProp } from "../types";

type Props = DrawerLayoutAndroidProps & {
  dir?: DirectionProp;
  noFlip?: boolean;
  className?: string;
};

/**
 * RTL-aware DrawerLayoutAndroid.
 * Flips `drawerPosition` (left ↔ right) in RTL.
 */
export const DrawerLayoutAndroid = React.forwardRef<RNDrawerLayoutAndroid, Props>(
  (props, ref) => {
    const { dir, noFlip, style, drawerPosition, ...rest } = props as any;

    const parentDirection = useDirection();
    const direction: Direction = dir
      ? dir === "auto"
        ? parentDirection
        : dir
      : parentDirection;

    const shouldFlip = !noFlip && direction === "rtl";
    const effectiveDirection: Direction = shouldFlip ? "rtl" : "ltr";

    const resolvedStyle = resolveStyle(style, effectiveDirection);

    // Flip drawer position in RTL
    let resolvedPosition = drawerPosition ?? "left";
    if (shouldFlip) {
      resolvedPosition = resolvedPosition === "left" ? "right" : "left";
    }

    const element = React.createElement(RNDrawerLayoutAndroid, {
      ...rest,
      style: resolvedStyle,
      drawerPosition: resolvedPosition,
      ref,
    } as any);

    if (dir) {
      return React.createElement(DirectionProvider, {
        dir: direction,
        children: element,
      });
    }

    return element;
  }
);

DrawerLayoutAndroid.displayName = "RTL(DrawerLayoutAndroid)";
