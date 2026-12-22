import React from "react";
import {
  DrawerLayoutAndroid as RNDrawerLayoutAndroid,
  type DrawerLayoutAndroidProps,
} from "react-native";
import { provideDirection, useRTLDirection } from "../hooks/useRTLDirection";
import { resolveComponentStyle } from "../transform/resolveStyle";
import type { DirectionProp } from "../types";

type Props = DrawerLayoutAndroidProps & {
  dir?: DirectionProp;
  noFlip?: boolean;
  className?: string;
};

/**
 * RTL-aware DrawerLayoutAndroid.
 * Flips `drawerPosition` (left ↔ right) in RTL.
 */
// See Image.tsx for why the ref type is spelled this way.
type DrawerLayoutAndroidRef = React.ComponentRef<typeof RNDrawerLayoutAndroid>;

export const DrawerLayoutAndroid: React.ForwardRefExoticComponent<
  React.PropsWithoutRef<Props> & React.RefAttributes<DrawerLayoutAndroidRef>
> = React.forwardRef<DrawerLayoutAndroidRef, Props>(
  (props, ref) => {
    const { dir, noFlip, style, drawerPosition, ...rest } = props as any;

    const { direction, shouldFlip, effectiveDirection, layout } = useRTLDirection(dir, noFlip);
    const resolvedStyle = resolveComponentStyle(style, effectiveDirection, layout);

    // Flip drawer position in RTL (in native RTL, React Native already does)
    let resolvedPosition = drawerPosition ?? "left";
    if (shouldFlip && !layout) {
      resolvedPosition = resolvedPosition === "left" ? "right" : "left";
    }

    const element = React.createElement(RNDrawerLayoutAndroid, {
      ...rest,
      style: resolvedStyle,
      drawerPosition: resolvedPosition,
      ref,
    } as any);

    return provideDirection(element, dir, direction, layout);
  }
);

DrawerLayoutAndroid.displayName = "RTL(DrawerLayoutAndroid)";
