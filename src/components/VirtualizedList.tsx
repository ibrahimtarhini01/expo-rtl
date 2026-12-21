import React from "react";
import { VirtualizedList as RNVirtualizedList } from "react-native";
import { DirectionProvider } from "../context/DirectionContext";
import { useRTLListProps } from "../hooks/useRTLListProps";
import type { RTLComponent, RTLExtraProps } from "./createRTLComponent";

// Not `VirtualizedListProps<any>`: that type is generic in RN's legacy types
// but not in the generated strict types RN uses by default from 0.87, so no
// spelling of it compiles against both. The props are read off the class
// prototype instead, which TypeScript types with `any` for a generic class's
// type parameters: items stay `any` on the legacy types, as they were.
// (`ComponentProps<typeof RNVirtualizedList>` would make them `unknown`.)
type VirtualizedListProps = (typeof RNVirtualizedList.prototype)["props"];

const VirtualizedListInner = React.forwardRef<unknown, VirtualizedListProps & RTLExtraProps>(
  (props, forwardedRef) => {
    const { dir } = props as RTLExtraProps;
    const { listProps, direction } = useRTLListProps(props);
    const element = React.createElement(RNVirtualizedList as any, { ...listProps, ref: forwardedRef });

    if (dir) {
      return React.createElement(DirectionProvider, {
        dir: direction,
        children: element,
      });
    }

    return element;
  }
);

VirtualizedListInner.displayName = "RTL(VirtualizedList)";

export const VirtualizedList = React.memo(
  VirtualizedListInner
) as unknown as RTLComponent<VirtualizedListProps>;
