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

const EMPTY_STYLES: Record<string, unknown> = {};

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

  // Cache factory-time constants so they are not re-evaluated on every render.
  const additionalStyleProps = options?.additionalStyleProps ?? null;
  const isTextLike = options?.isTextLike ?? false;
  const isTextInput = options?.isTextInput ?? false;

  const RTLComponent = React.forwardRef<unknown, Props>((props, ref) => {
    const { dir, noFlip, style, ...restAll } = props as any;

    const parentDirection = useDirection();

    // Resolve effective direction
    const direction: Direction = React.useMemo(
      () => (dir ? (dir === "auto" ? parentDirection : dir) : parentDirection),
      [dir, parentDirection]
    );

    const effectiveDirection: Direction =
      !noFlip && direction === "rtl" ? "rtl" : "ltr";

    // Transform the main style prop.
    // useMemo avoids re-running StyleSheet.flatten + flipStyle when style/direction
    // hasn't changed. Most effective when style is referentially stable
    // (e.g. from StyleSheet.create or defined outside render).
    const resolvedStyle = React.useMemo(
      () => resolveStyle(style as any, effectiveDirection),
      [style, effectiveDirection]
    );

    // Transform additional style props (e.g. contentContainerStyle).
    // Build a clean rest object without those props to avoid mutating the spread.
    const rest: Record<string, unknown> = { ...restAll };
    const extraStyles = React.useMemo(() => {
      if (!additionalStyleProps) return EMPTY_STYLES;
      const result: Record<string, unknown> = {};
      for (const prop of additionalStyleProps) {
        const value = (props as any)[prop];
        if (value != null) {
          result[prop] = resolveStyle(value as any, effectiveDirection);
        }
      }
      return result;
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [effectiveDirection, ...(additionalStyleProps?.map((p) => (props as any)[p]) ?? [])]);

    if (additionalStyleProps) {
      for (const prop of additionalStyleProps) delete rest[prop];
    }

    // For Text: inject writingDirection and default textAlign for proper bidi rendering.
    // For TextInput: skip writingDirection — changing it at runtime causes a
    // React Native bug where text disappears until the input is re-focused.
    // TextInput alignment is already handled by textAlign flipping in flipStyle.
    let finalStyle = resolvedStyle;
    if (isTextLike || isTextInput) {
      const flat = resolvedStyle ? (StyleSheet.flatten(resolvedStyle) as any) : {};
      const defaults: Record<string, string> = {};
      // For Text: inject writingDirection for proper bidi rendering.
      // For TextInput: skip writingDirection — causes RN bug where text disappears.
      if (isTextLike && !isTextInput) {
        defaults.writingDirection = direction;
      }
      // If no explicit textAlign, default to direction-aware alignment
      if (!flat.textAlign) {
        defaults.textAlign = direction === "rtl" ? "right" : "left";
      }
      if (Object.keys(defaults).length > 0) {
        finalStyle = StyleSheet.flatten([
          defaults as any,
          resolvedStyle as any,
        ]) as typeof resolvedStyle;
      }
    }

    const element = React.createElement(Component, {
      ...rest,
      ...extraStyles,
      style: finalStyle,
      ref,
    } as any);

    // If this component sets a direction, wrap children in a provider
    if (dir) {
      return React.createElement(DirectionProvider, {
        dir: direction,
        children: element,
      });
    }

    return element;
  });

  RTLComponent.displayName = `RTL(${
    Component.displayName || (Component as any).name || "Component"
  })`;

  return React.memo(RTLComponent) as React.ForwardRefExoticComponent<
    React.PropsWithoutRef<Props> & React.RefAttributes<unknown>
  >;
}
