import React from "react";
import { StyleSheet } from "react-native";
import { DirectionProvider, useDirection } from "../context/DirectionContext";
import { resolveStyle } from "../transform/resolveStyle";
import type { Direction, DirectionProp } from "../types";

export interface RTLComponentOptions {
  /** Additional style props to transform (e.g. "contentContainerStyle") */
  additionalStyleProps?: string[];
  /** For Text-like components: also set writingDirection */
  isTextLike?: boolean;
  /** For TextInput: flip textAlign but skip writingDirection (avoids RN rendering bug) */
  isTextInput?: boolean;
}

/**
 * Factory that wraps any React Native component with RTL support.
 *
 * - Adds a `dir` prop that sets direction for this component and its children
 * - Adds a `noFlip` prop to opt out of style transformation on this component
 * - Transforms `style` (and any additionalStyleProps) based on resolved direction
 * - Forwards ref to the underlying component
 */
export function createRTLComponent<P extends object>(
  Component: React.ComponentType<P>,
  options?: RTLComponentOptions
) {
  type Props = P & {
    dir?: DirectionProp;
    /** When true, this component's styles are NOT flipped in RTL. Children are unaffected. */
    noFlip?: boolean;
    /** NativeWind className support (requires `expo-rtl/nativewind` import) */
    className?: string;
  };

  const RTLComponent = React.forwardRef<unknown, Props>((props, ref) => {
    const { dir, noFlip, style, ...rest } = props as any;

    const parentDirection = useDirection();
    const direction: Direction = dir
      ? dir === "auto"
        ? parentDirection
        : dir
      : parentDirection;

    // If noFlip, pass styles through without transformation
    const shouldFlip = !noFlip && direction === "rtl";
    const effectiveDirection: Direction = shouldFlip ? "rtl" : "ltr";

    // Transform the main style prop
    const resolvedStyle = resolveStyle(style as any, effectiveDirection);

    // Transform additional style props (e.g. contentContainerStyle)
    const extraStyles: Record<string, unknown> = {};
    if (options?.additionalStyleProps) {
      for (const prop of options.additionalStyleProps) {
        const value = (props as any)[prop];
        if (value != null) {
          extraStyles[prop] = resolveStyle(value as any, effectiveDirection);
          delete (rest as any)[prop];
        }
      }
    }

    // For Text: inject writingDirection and default textAlign for proper bidi rendering.
    // For TextInput: skip writingDirection — changing it at runtime causes a
    // React Native bug where text disappears until the input is re-focused.
    // TextInput alignment is already handled by textAlign flipping in flipStyle.
    let finalStyle = resolvedStyle;
    if (options?.isTextLike || options?.isTextInput) {
      const flat = resolvedStyle ? StyleSheet.flatten(resolvedStyle) as any : {};
      const defaults: Record<string, string> = {};
      // For Text: inject writingDirection for proper bidi rendering.
      // For TextInput: skip writingDirection — causes RN bug where text disappears.
      if (options?.isTextLike && !options?.isTextInput) {
        defaults.writingDirection = direction;
      }
      // If no explicit textAlign, default to direction-aware alignment
      if (!flat.textAlign) {
        defaults.textAlign = direction === "rtl" ? "right" : "left";
      }
      finalStyle = StyleSheet.flatten([
        defaults as any,
        resolvedStyle as any,
      ]) as typeof resolvedStyle;
    }

    const element = React.createElement(Component, {
      ...rest,
      ...extraStyles,
      style: finalStyle,
      ref,
    } as any);

    // If this component sets a direction, wrap children in a provider
    if (dir) {
      return React.createElement(
        DirectionProvider,
        { dir: direction, children: element }
      );
    }

    return element;
  });

  RTLComponent.displayName = `RTL(${
    Component.displayName || (Component as any).name || "Component"
  })`;

  return RTLComponent as React.ForwardRefExoticComponent<
    React.PropsWithoutRef<Props> & React.RefAttributes<unknown>
  >;
}
