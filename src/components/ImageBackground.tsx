import React from "react";
import {
  ImageBackground as RNImageBackground,
  type ImageBackgroundProps,
} from "react-native";
import { DirectionProvider, useDirection } from "../context/DirectionContext";
import { mirrorImageStyle } from "../transform/mirrorImageStyle";
import { resolveStyle } from "../transform/resolveStyle";
import type { Direction, DirectionProp } from "../types";

type Props = ImageBackgroundProps & {
  dir?: DirectionProp;
  /** When true, the background image is mirrored horizontally in RTL */
  flip?: boolean;
  /** When true, this component's styles are NOT flipped in RTL */
  /** NativeWind className support (requires `expo-rtl/nativewind` import) */
  className?: string;
  noFlip?: boolean;
};

export const ImageBackground = React.forwardRef<RNImageBackground, Props>(
  (props, ref) => {
    const { dir, flip, noFlip, style, imageStyle, ...rest } = props as any;

    const parentDirection = useDirection();
    const direction: Direction = dir
      ? dir === "auto"
        ? parentDirection
        : dir
      : parentDirection;

    const effectiveDirection = noFlip ? "ltr" as const : direction;
    const resolvedStyle = resolveStyle(style, effectiveDirection);
    const resolvedImageStyle = resolveStyle(imageStyle, effectiveDirection);

    const shouldFlip = flip && direction === "rtl";
    const finalImageStyle = shouldFlip
      ? mirrorImageStyle(imageStyle, resolvedImageStyle)
      : resolvedImageStyle;

    const element = React.createElement(RNImageBackground, {
      ...rest,
      style: resolvedStyle,
      imageStyle: finalImageStyle,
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

ImageBackground.displayName = "RTL(ImageBackground)";
