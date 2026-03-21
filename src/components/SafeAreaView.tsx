import {
  SafeAreaView as RNSafeAreaView,
  type SafeAreaViewProps,
} from "react-native-safe-area-context";
import { createRTLComponent } from "./createRTLComponent";

export const SafeAreaView =
  createRTLComponent<SafeAreaViewProps>(RNSafeAreaView);
