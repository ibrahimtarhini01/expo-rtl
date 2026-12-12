import {
  ActivityIndicator as RNActivityIndicator,
  type ActivityIndicatorProps,
} from "react-native";
import { createRTLComponent, type RTLComponent } from "./createRTLComponent";

export const ActivityIndicator: RTLComponent<ActivityIndicatorProps> =
  createRTLComponent<ActivityIndicatorProps>(RNActivityIndicator);
