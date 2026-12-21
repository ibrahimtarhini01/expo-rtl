import React, { useMemo } from "react";
import {
  FlatList as RNFlatList,
  type FlatListProps,
} from "react-native";
import { DirectionProvider } from "../context/DirectionContext";
import { useRTLDirection } from "../hooks/useRTLDirection";
import { getEffectiveInverted } from "../utils/getEffectiveInverted";
import { resolveStyle } from "../transform/resolveStyle";
import type { DirectionProp } from "../types";

type Props<T> = FlatListProps<T> & { dir?: DirectionProp; noFlip?: boolean; className?: string };

function FlatListInner<T>(props: Props<T>, forwardedRef: React.Ref<RNFlatList<T>>) {
  // Strip all custom props so they never reach the native component
  const {
    dir,
    noFlip,
    style,
    contentContainerStyle,
    columnWrapperStyle,
    numColumns,
    horizontal,
    inverted,
    ...rest
  } = props as any;

  const { direction, shouldFlip, effectiveDirection } = useRTLDirection(dir, noFlip);
  const isRTLHorizontal = horizontal && shouldFlip;

  // For RTL horizontal, toggle the inverted prop to reverse scroll direction
  const effectiveInverted = getEffectiveInverted(inverted, isRTLHorizontal);

  const resolvedStyle = resolveStyle(style, effectiveDirection);
  // A horizontal list in RTL is mirrored as a whole by `inverted`, which already
  // moves its content's left padding to the right. Flipping here would undo that.
  const resolvedContentStyle = resolveStyle(
    contentContainerStyle,
    isRTLHorizontal ? "ltr" : effectiveDirection
  );
  // React Native lays each row of a grid out with its own `flexDirection: "row"`,
  // so the row has to be flipped even when the app sets no columnWrapperStyle.
  // Memoized: a new style object would re-render every row.
  const isRTLGrid = numColumns > 1 && shouldFlip;
  const resolvedColumnStyle = useMemo(
    () =>
      resolveStyle(
        isRTLGrid ? [{ flexDirection: "row" }, columnWrapperStyle] : columnWrapperStyle,
        effectiveDirection
      ),
    [isRTLGrid, columnWrapperStyle, effectiveDirection]
  );

  const element = React.createElement(RNFlatList, {
    ...rest,
    numColumns,
    horizontal,
    inverted: effectiveInverted,
    style: resolvedStyle,
    contentContainerStyle: resolvedContentStyle,
    columnWrapperStyle: resolvedColumnStyle,
    ref: forwardedRef,
  });

  if (dir) {
    return React.createElement(DirectionProvider, {
      dir: direction,
      children: element,
    });
  }

  return element;
}

export const FlatList = React.forwardRef(FlatListInner) as <T>(
  props: Props<T> & React.RefAttributes<RNFlatList<T>>
) => React.ReactElement | null;

(FlatList as any).displayName = "RTL(FlatList)";
