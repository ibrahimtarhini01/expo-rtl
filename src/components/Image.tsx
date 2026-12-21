import React from "react";
import { Image as RNImage, type ImageProps } from "react-native";
import { DirectionProvider, useDirection } from "../context/DirectionContext";
import { mirrorImageStyle } from "../transform/mirrorImageStyle";
import { resolveStyle } from "../transform/resolveStyle";
import type { Direction, DirectionProp } from "../types";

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

  const parentDirection = useDirection();
  const direction: Direction = dir
    ? dir === "auto"
      ? parentDirection
      : dir
    : parentDirection;

  const effectiveDirection = noFlip ? "ltr" as const : direction;
  const resolvedStyle = resolveStyle(style, effectiveDirection);

  const shouldFlip = flip && direction === "rtl";
  const finalStyle = shouldFlip ? mirrorImageStyle(style, resolvedStyle) : resolvedStyle;

  const element = React.createElement(RNImage, {
    ...rest,
    style: finalStyle,
    ref,
  } as any);

  if (dir) {
    return React.createElement(DirectionProvider, {
      dir: direction,
      children: element,
    });
  }

  return element;
});

Image.displayName = "RTL(Image)";
