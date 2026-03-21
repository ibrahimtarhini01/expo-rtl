import {
  TouchableWithoutFeedback as RNTouchableWithoutFeedback,
  type TouchableWithoutFeedbackProps,
} from "react-native";
import { createRTLComponent } from "./createRTLComponent";

export const TouchableWithoutFeedback =
  createRTLComponent<TouchableWithoutFeedbackProps>(
    RNTouchableWithoutFeedback
  );
