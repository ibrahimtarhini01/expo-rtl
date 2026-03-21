import {
  TouchableOpacity as RNTouchableOpacity,
  type TouchableOpacityProps,
} from "react-native";
import { createRTLComponent } from "./createRTLComponent";

export const TouchableOpacity =
  createRTLComponent<TouchableOpacityProps>(RNTouchableOpacity);
