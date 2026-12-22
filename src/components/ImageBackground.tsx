import React from "react";
import {
  ImageBackground as RNImageBackground,
  type ImageBackgroundProps,
} from "react-native";
import { provideDirection, useRTLDirection } from "../hooks/useRTLDirection";
import { mirrorImageStyle } from "../transform/mirrorImageStyle";
import { resolveComponentStyle, resolveInnerStyle } from "../transform/resolveStyle";
import type { DirectionProp } from "../types";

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

    const { direction, effectiveDirection, layout } = useRTLDirection(dir, noFlip);
    const resolvedStyle = resolveComponentStyle(style, effectiveDirection, layout);
    const resolveImage = (value: any) => resolveInnerStyle(value, effectiveDirection, layout);

    const shouldFlip = flip && direction === "rtl";
    const finalImageStyle = shouldFlip
      ? mirrorImageStyle(imageStyle, resolveImage)
      : resolveImage(imageStyle);

    const element = React.createElement(RNImageBackground, {
      ...rest,
      style: resolvedStyle,
      imageStyle: finalImageStyle,
      ref,
    } as any);

    return provideDirection(element, dir, direction, layout);
  }
);

ImageBackground.displayName = "RTL(ImageBackground)";
