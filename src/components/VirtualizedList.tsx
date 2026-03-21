import {
  VirtualizedList as RNVirtualizedList,
  type VirtualizedListProps,
} from "react-native";
import { createRTLComponent } from "./createRTLComponent";

export const VirtualizedList = createRTLComponent<
  VirtualizedListProps<any>
>(RNVirtualizedList as any, {
  additionalStyleProps: ["contentContainerStyle"],
});
