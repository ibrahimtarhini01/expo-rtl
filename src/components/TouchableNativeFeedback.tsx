import {
  TouchableNativeFeedback as RNTouchableNativeFeedback,
  type TouchableNativeFeedbackProps,
} from "react-native";
import { createRTLComponent, type RTLComponent } from "./createRTLComponent";

export const TouchableNativeFeedback: RTLComponent<TouchableNativeFeedbackProps> =
  createRTLComponent<TouchableNativeFeedbackProps>(RNTouchableNativeFeedback);
