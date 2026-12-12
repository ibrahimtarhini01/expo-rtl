import {
  KeyboardAvoidingView as RNKeyboardAvoidingView,
  type KeyboardAvoidingViewProps,
} from "react-native";
import { createRTLComponent, type RTLComponent } from "./createRTLComponent";

export const KeyboardAvoidingView: RTLComponent<KeyboardAvoidingViewProps> =
  createRTLComponent<KeyboardAvoidingViewProps>(RNKeyboardAvoidingView, {
    additionalStyleProps: ["contentContainerStyle"],
  });
