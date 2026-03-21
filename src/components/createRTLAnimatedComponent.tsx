import React from "react";
import { Animated, StyleSheet } from "react-native";
import { DirectionProvider, useDirection } from "../context/DirectionContext";
import { flipStyle } from "../transform/flipStyle";
import { NEGATE_TRANSFORMS } from "../transform/propertyMap";
import type { Direction, DirectionProp } from "../types";

/**
 * Flips transforms for animated styles.
 * Uses Animated.multiply for Animated.Value objects instead of plain negation.
 */
function flipAnimatedTransforms(
  transforms: Array<Record<string, any>>
): Array<Record<string, any>> {
  return transforms.map((t) => {
    const entries = Object.entries(t);
    if (entries.length === 0) return t;

    const [key, value] = entries[0];
    if (!NEGATE_TRANSFORMS.has(key)) return t;

    if (typeof value === "number") {
      return { [key]: -value };
    }
    // Animated.Value or Animated.AnimatedInterpolation
    if (value && typeof value === "object" && typeof value.__getValue === "function") {
      return { [key]: Animated.multiply(value, -1) };
    }
    return t;
  });
}

/**
 * Resolves an animated style for RTL.
 * Handles both static and Animated.Value values in the same style object.
 */
function resolveAnimatedStyle(style: any, direction: Direction): any {
  if (style == null) return undefined;
  const flat = StyleSheet.flatten(style);
  if (direction === "ltr") return flat;

  const { transform, ...rest } = flat as any;
  const flippedRest = flipStyle(rest);

  if (!transform || !Array.isArray(transform)) return flippedRest;

  return {
    ...flippedRest,
    transform: flipAnimatedTransforms(transform),
  };
}

/**
 * Factory that wraps an Animated component with RTL support.
 *
 * Unlike createRTLComponent, this handles Animated.Value objects in transforms
 * by using Animated.multiply(value, -1) instead of plain numeric negation.
 *
 * @example
 * const AnimatedView = createRTLAnimatedComponent(Animated.View);
 */
export function createRTLAnimatedComponent(
  AnimatedComponent: React.ComponentType<any>
) {
  type Props = {
    dir?: DirectionProp;
    noFlip?: boolean;
    style?: any;
    children?: React.ReactNode;
    [key: string]: any;
  };

  const RTLAnimated = React.forwardRef<unknown, Props>((props, ref) => {
    const { dir, noFlip, style, ...rest } = props;

    const parentDirection = useDirection();
    const direction: Direction = dir
      ? dir === "auto"
        ? parentDirection
        : dir
      : parentDirection;

    const shouldFlip = !noFlip && direction === "rtl";
    const effectiveDirection: Direction = shouldFlip ? "rtl" : "ltr";
    const resolvedStyle = resolveAnimatedStyle(style, effectiveDirection);

    const element = React.createElement(AnimatedComponent, {
      ...rest,
      style: resolvedStyle,
      ref,
    });

    if (dir) {
      return React.createElement(DirectionProvider, {
        dir: direction,
        children: element,
      });
    }
    return element;
  });

  RTLAnimated.displayName = `RTLAnimated(${
    AnimatedComponent.displayName || (AnimatedComponent as any).name || "Component"
  })`;

  return RTLAnimated;
}
