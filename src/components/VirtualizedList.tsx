import { VirtualizedList as RNVirtualizedList } from "react-native";
import { createRTLComponent, type RTLComponent } from "./createRTLComponent";

// Not `VirtualizedListProps<any>`: that type is generic in RN's legacy types
// but not in the generated strict types RN uses by default from 0.87, so no
// spelling of it compiles against both. The props are read off the class
// prototype instead, which TypeScript types with `any` for a generic class's
// type parameters: items stay `any` on the legacy types, as they were.
// (`ComponentProps<typeof RNVirtualizedList>` would make them `unknown`.)
type VirtualizedListProps = (typeof RNVirtualizedList.prototype)["props"];

export const VirtualizedList: RTLComponent<VirtualizedListProps> =
  createRTLComponent<VirtualizedListProps>(RNVirtualizedList as any, {
    additionalStyleProps: ["contentContainerStyle"],
    isVirtualizedList: true,
  });
