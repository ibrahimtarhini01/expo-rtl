import {
  ActivityIndicator as RNActivityIndicator,
  type ActivityIndicatorProps,
} from "react-native";
import { createRTLComponent } from "./createRTLComponent";

export const ActivityIndicator =
  createRTLComponent<ActivityIndicatorProps>(RNActivityIndicator);
