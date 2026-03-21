import { View as RNView, type ViewProps } from "react-native";
import { createRTLComponent } from "./createRTLComponent";

export const View = createRTLComponent<ViewProps>(RNView);
