import React from "react";
import { Image as RNImage, StyleSheet, type ImageProps } from "react-native";
import { provideDirection, useRTLDirection } from "../hooks/useRTLDirection";
import { resolveComponentStyle } from "../transform/resolveStyle";
import type { DirectionProp } from "../types";

type Props = ImageProps & {
  dir?: DirectionProp;
  /** When true, the image is mirrored horizontally in RTL (e.g. arrows, chevrons) */
  flip?: boolean;
  /** When true, this component's styles are NOT flipped in RTL */
  noFlip?: boolean;
  /** NativeWind className support (requires `expo-rtl/nativewind` import) */
  className?: string;
};

// `ComponentRef<typeof RNImage>` rather than `RNImage`: in RN's generated
// strict types (the default from 0.87) `Image` is a value, and the instance
// type lives in a module the generated .d.ts cannot import (TS2742).
type ImageRef = React.ComponentRef<typeof RNImage>;

export const Image: React.ForwardRefExoticComponent<
  React.PropsWithoutRef<Props> & React.RefAttributes<ImageRef>
> = React.forwardRef<ImageRef, Props>((props, ref) => {
  const { dir, flip, noFlip, style, ...rest } = props;

  const { direction, effectiveDirection, layout } = useRTLDirection(dir, noFlip);
  const resolvedStyle = resolveComponentStyle(style, effectiveDirection, layout);

  const shouldFlip = flip && direction === "rtl";
  const finalStyle = shouldFlip
    ? StyleSheet.flatten([resolvedStyle, { transform: [{ scaleX: -1 }] }])
    : resolvedStyle;

  const element = React.createElement(RNImage, {
    ...rest,
    style: finalStyle,
    ref,
  } as any);

  return provideDirection(element, dir, direction, layout);
});

Image.displayName = "RTL(Image)";
