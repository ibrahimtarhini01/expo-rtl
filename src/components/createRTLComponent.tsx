import React from "react";
import { StyleSheet } from "react-native";
import { provideDirection, useRTLDirection } from "../hooks/useRTLDirection";
import { resolveComponentStyle, resolveInnerStyle } from "../transform/resolveStyle";
import { getEffectiveInverted } from "../utils/getEffectiveInverted";
import type { DirectionProp } from "../types";

export interface RTLComponentOptions {
  /** Additional style props to transform (e.g. "contentContainerStyle") */
  additionalStyleProps?: string[];
  /** For Text-like components: also set writingDirection */
  isTextLike?: boolean;
  /** For TextInput: flip textAlign but skip writingDirection (avoids RN rendering bug) */
  isTextInput?: boolean;
  /** For VirtualizedList: horizontal lists need `inverted` in native RTL */
  isVirtualizedList?: boolean;
  /**
   * Set to false for a component that ignores its `style` prop. In native RTL
   * (`I18nManager.isRTL`) the direction is then left for its children to set.
   */
  appliesStyle?: boolean;
}

/** Props every wrapped component accepts on top of the React Native ones. */
export type RTLExtraProps = {
  dir?: DirectionProp;
  /** When true, this component's styles are NOT flipped in RTL. Children are unaffected. */
  noFlip?: boolean;
  /** NativeWind className support (requires `expo-rtl/nativewind` import) */
  className?: string;
};

/**
 * Type of a component made by `createRTLComponent`.
 *
 * Component files annotate their export with it (`RTLComponent<ViewProps>`)
 * so the generated `.d.ts` names only public react-native types. Left to
 * inference, tsc expands props aliases such as `TouchableOpacityProps` from
 * RN's generated "strict" types (the default from RN 0.87) into internal
 * types it cannot import, and the build fails with TS2742.
 */
export type RTLComponent<P> = React.ForwardRefExoticComponent<
  React.PropsWithoutRef<P & RTLExtraProps> & React.RefAttributes<unknown>
>;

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
): RTLComponent<P> {
  type Props = P & RTLExtraProps;

  // Cache factory-time constants so they are not re-evaluated on every render.
  const additionalStyleProps = options?.additionalStyleProps ?? null;
  const isTextLike = options?.isTextLike ?? false;
  const isTextInput = options?.isTextInput ?? false;
  const isVirtualizedList = options?.isVirtualizedList ?? false;
  const appliesStyle = options?.appliesStyle ?? true;

  const RTLComponent = React.forwardRef<unknown, Props>((props, ref) => {
    const { dir, noFlip, style, ...restAll } = props as any;

    const keepNativeLayout = isVirtualizedList && !!restAll.horizontal;
    const { direction, effectiveDirection, layout } = useRTLDirection(
      dir,
      noFlip,
      keepNativeLayout
    );

    // Transform the main style prop.
    // useMemo avoids re-running StyleSheet.flatten + flipStyle when style/direction
    // hasn't changed. Most effective when style is referentially stable
    // (e.g. from StyleSheet.create or defined outside render).
    const resolvedStyle = React.useMemo(
      () => resolveComponentStyle(style as any, effectiveDirection, layout, isTextInput),
      [style, effectiveDirection, layout]
    );

    // Transform additional style props (e.g. contentContainerStyle) and build
    // a clean rest object without those props to avoid mutating the spread.
    const rest: Record<string, unknown> = { ...restAll };
    const extraStyles: Record<string, unknown> = {};
    if (additionalStyleProps) {
      for (const prop of additionalStyleProps) {
        const value = (props as any)[prop];
        if (value != null) {
          extraStyles[prop] = resolveInnerStyle(value as any, effectiveDirection, layout);
        }
        delete rest[prop];
      }
    }
    if (keepNativeLayout && layout) {
      rest.inverted = getEffectiveInverted(
        restAll.inverted,
        effectiveDirection !== layout.own
      );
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
        // React Native swaps a Text's left/right when it is laid out RTL natively
        const alignsRight = direction === "rtl" && (isTextInput || layout?.own !== "rtl");
        defaults.textAlign = alignsRight ? "right" : "left";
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
    return provideDirection(element, dir, direction, appliesStyle ? layout : null);
  });

  RTLComponent.displayName = `RTL(${
    Component.displayName || (Component as any).name || "Component"
  })`;

  return React.memo(RTLComponent) as RTLComponent<P>;
}
