import React from "react";
import { Button as RNButton, type ButtonProps } from "react-native";
import { DirectionProvider, useInheritedDirection } from "../context/DirectionContext";
import type { Direction, DirectionProp } from "../types";

type Props = ButtonProps & {
  dir?: DirectionProp;
  className?: string;
};

// See Image.tsx for why the ref type is spelled this way.
type ButtonRef = React.ComponentRef<typeof RNButton>;

/**
 * RTL-aware Button.
 * Button has no style prop, but wrapping it allows it to participate
 * in the direction context tree so children (if any) inherit direction.
 */
export const Button: React.ForwardRefExoticComponent<
  React.PropsWithoutRef<Props> & React.RefAttributes<ButtonRef>
> = React.forwardRef<ButtonRef, Props>((props, ref) => {
  const { dir, ...rest } = props;

  const parentDirection = useInheritedDirection();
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
