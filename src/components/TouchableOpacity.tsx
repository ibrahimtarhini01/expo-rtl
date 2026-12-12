import {
  TouchableOpacity as RNTouchableOpacity,
  type TouchableOpacityProps,
} from "react-native";
import { createRTLComponent, type RTLComponent } from "./createRTLComponent";

export const TouchableOpacity: RTLComponent<TouchableOpacityProps> =
  createRTLComponent<TouchableOpacityProps>(RNTouchableOpacity);
