import {
  RefreshControl as RNRefreshControl,
  type RefreshControlProps,
} from "react-native";
import { createRTLComponent } from "./createRTLComponent";

export const RefreshControl = createRTLComponent<RefreshControlProps>(
  RNRefreshControl
);
