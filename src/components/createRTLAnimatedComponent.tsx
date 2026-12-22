import React from "react";
import { Animated, StyleSheet } from "react-native";
import { provideDirection, useRTLDirection } from "../hooks/useRTLDirection";
import { flipStyle } from "../transform/flipStyle";
import { NEGATE_TRANSFORMS } from "../transform/propertyMap";
import { layoutStyle, type NativeLayout } from "../transform/nativeLayout";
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
function resolveAnimatedStyle(
  style: any,
  direction: Direction,
  layout: NativeLayout | null
): any {
  if (typeof style === "function") {
    return (...args: unknown[]) => resolveAnimatedStyle(style(...args), direction, layout);
  }
  const flat = StyleSheet.flatten(style);
  if (!layout && (flat == null || direction === "ltr")) return flat ?? undefined;

  // Transforms are handled apart, so only they need to know about Animated values
  const { transform, ...rest } = (flat ?? {}) as any;
  const resolved: any = layout ? layoutStyle(rest, layout) : flipStyle(rest);
  if (!transform) return resolved;
  if (!Array.isArray(transform)) return { ...resolved, transform };

  return {
    ...resolved,
    transform: [
      // Set by layoutStyle in place of a relative offset
      ...(resolved.transform ?? []),
      ...(direction === "rtl" ? flipAnimatedTransforms(transform) : transform),
    ],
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

    const { direction, effectiveDirection, layout } = useRTLDirection(dir, noFlip);
    const resolvedStyle = resolveAnimatedStyle(style, effectiveDirection, layout);

    const element = React.createElement(AnimatedComponent, {
      ...rest,
      style: resolvedStyle,
      ref,
    });

    return provideDirection(element, dir, direction, layout);
  });

  RTLAnimated.displayName = `RTLAnimated(${
    AnimatedComponent.displayName || (AnimatedComponent as any).name || "Component"
  })`;

  return RTLAnimated;
}
