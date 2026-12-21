import React, { useMemo } from "react";
import {
  FlatList as RNFlatList,
  type FlatListProps,
} from "react-native";
import { DirectionProvider } from "../context/DirectionContext";
import { useRTLListProps } from "../hooks/useRTLListProps";
import { resolveStyle } from "../transform/resolveStyle";
import type { DirectionProp } from "../types";

type Props<T> = FlatListProps<T> & { dir?: DirectionProp; noFlip?: boolean; className?: string };

function FlatListInner<T>(props: Props<T>, forwardedRef: React.Ref<RNFlatList<T>>) {
  const { dir, columnWrapperStyle, numColumns } = props as any;
  const { listProps, direction, shouldFlip, effectiveDirection } = useRTLListProps(props);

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
    ...listProps,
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
