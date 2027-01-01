import React, { useContext, useMemo } from "react";
import {
  DirectionProvider,
  NativeLayoutContext,
  useInheritedDirection,
} from "../context/DirectionContext";
import { getNativeDirection, type NativeLayout } from "../transform/nativeLayout";
import type { Direction, DirectionProp } from "../types";

/**
 * Resolves the effective RTL direction for a component.
 * Encapsulates the direction inheritance + noFlip logic shared across all RTL components.
 *
 * `layout` is null unless React Native itself lays the app out RTL; see
 * `nativeLayout.ts`. `keepNativeLayout` is for components whose JavaScript
 * assumes `I18nManager.isRTL` (horizontal virtualized lists): they stay in the
 * native direction and are mirrored by hand.
 * @internal
 */
export function useRTLDirection(
  dir?: DirectionProp,
  noFlip?: boolean,
  keepNativeLayout?: boolean
) {
  const parentDirection = useInheritedDirection();
  const parentLayout = useContext(NativeLayoutContext);
  const nativeDirection = getNativeDirection();
  return useMemo(() => {
    const direction: Direction = dir
      ? dir === "auto"
        ? parentDirection
        : dir
      : parentDirection;
    const shouldFlip = !noFlip && direction === "rtl";
    const effectiveDirection: Direction = shouldFlip ? "rtl" : "ltr";
    const layout: NativeLayout | null =
      nativeDirection === "rtl"
        ? {
            own: keepNativeLayout ? nativeDirection : effectiveDirection,
            parent: parentLayout,
          }
        : null;
    return { direction, shouldFlip, effectiveDirection, layout };
  }, [dir, noFlip, keepNativeLayout, parentDirection, parentLayout, nativeDirection]);
}

/**
 * Passes a component's direction on to its children: the `dir` prop, and in
 * native RTL the direction they are laid out in.
 * @internal
 */
export function provideDirection(
  element: React.ReactElement,
  dir: DirectionProp | undefined,
  direction: Direction,
  layout: NativeLayout | null
): React.ReactElement {
  let result = element;
  // Always present in native RTL, even when nothing changes, so that switching
  // the language at runtime doesn't remount the children.
  if (layout) {
    result = React.createElement(NativeLayoutContext.Provider, { value: layout.own }, result);
  }
  if (dir) {
    result = React.createElement(DirectionProvider, { dir: direction, children: result });
  }
  return result;
}
