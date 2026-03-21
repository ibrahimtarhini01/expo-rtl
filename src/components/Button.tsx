import React from "react";
import { Button as RNButton, type ButtonProps } from "react-native";
import { DirectionProvider, useDirection } from "../context/DirectionContext";
import type { Direction, DirectionProp } from "../types";

type Props = ButtonProps & {
  dir?: DirectionProp;
  className?: string;
};

/**
 * RTL-aware Button.
 * Button has no style prop, but wrapping it allows it to participate
 * in the direction context tree so children (if any) inherit direction.
 */
export const Button = React.forwardRef<RNButton, Props>((props, ref) => {
  const { dir, ...rest } = props;

  const parentDirection = useDirection();
  const direction: Direction = dir
    ? dir === "auto"
      ? parentDirection
      : dir
    : parentDirection;

  const element = React.createElement(RNButton, { ...rest, ref } as any);

  if (dir) {
    return React.createElement(DirectionProvider, {
      dir: direction,
      children: element,
    });
  }

  return element;
});

Button.displayName = "RTL(Button)";
