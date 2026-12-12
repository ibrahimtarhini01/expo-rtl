import {
  RefreshControl as RNRefreshControl,
  type RefreshControlProps,
} from "react-native";
import { createRTLComponent, type RTLComponent } from "./createRTLComponent";

export const RefreshControl: RTLComponent<RefreshControlProps> =
  createRTLComponent<RefreshControlProps>(
  RNRefreshControl
);
