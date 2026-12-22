import React, { useMemo } from "react";
import {
  FlatList as RNFlatList,
  type FlatListProps,
} from "react-native";
import { provideDirection } from "../hooks/useRTLDirection";
import { useRTLListProps } from "../hooks/useRTLListProps";
import { resolveInnerStyle } from "../transform/resolveStyle";
import type { DirectionProp } from "../types";

type Props<T> = FlatListProps<T> & { dir?: DirectionProp; noFlip?: boolean; className?: string };

function FlatListInner<T>(props: Props<T>, forwardedRef: React.Ref<RNFlatList<T>>) {
  const { dir, columnWrapperStyle, numColumns } = props as any;
  const { listProps, direction, shouldFlip, effectiveDirection, layout } = useRTLListProps(props);

  // React Native lays each row of a grid out with its own `flexDirection: "row"`,
  // so the row has to be flipped even when the app sets no columnWrapperStyle.
  // In native RTL, React Native lays the row out from the right itself.
  // Memoized: a new style object would re-render every row.
  const isRTLGrid = numColumns > 1 && shouldFlip && !layout;
  const resolvedColumnStyle = useMemo(
    () =>
      resolveInnerStyle(
        isRTLGrid ? [{ flexDirection: "row" }, columnWrapperStyle] : columnWrapperStyle,
        effectiveDirection,
        layout
      ),
    [isRTLGrid, columnWrapperStyle, effectiveDirection, layout]
  );

  const element = React.createElement(RNFlatList, {
    ...listProps,
    columnWrapperStyle: resolvedColumnStyle,
    ref: forwardedRef,
  });

  return provideDirection(element, dir, direction, layout);
}

export const FlatList = React.forwardRef(FlatListInner) as <T>(
  props: Props<T> & React.RefAttributes<RNFlatList<T>>
) => React.ReactElement | null;

(FlatList as any).displayName = "RTL(FlatList)";
