import {
  TouchableWithoutFeedback as RNTouchableWithoutFeedback,
  type TouchableWithoutFeedbackProps,
} from "react-native";
import { createRTLComponent, type RTLComponent } from "./createRTLComponent";

export const TouchableWithoutFeedback: RTLComponent<TouchableWithoutFeedbackProps> =
  createRTLComponent<TouchableWithoutFeedbackProps>(
    RNTouchableWithoutFeedback,
    { appliesStyle: false }
  );
