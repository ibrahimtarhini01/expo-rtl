import {
  TouchableNativeFeedback as RNTouchableNativeFeedback,
  type TouchableNativeFeedbackProps,
} from "react-native";
import { createRTLComponent } from "./createRTLComponent";

export const TouchableNativeFeedback = createRTLComponent<TouchableNativeFeedbackProps>(
  RNTouchableNativeFeedback
);
