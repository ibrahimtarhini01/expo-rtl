import { View as RNView, type ViewProps } from "react-native";
import { createRTLComponent, type RTLComponent } from "./createRTLComponent";

export const View: RTLComponent<ViewProps> =
  createRTLComponent<ViewProps>(RNView);
