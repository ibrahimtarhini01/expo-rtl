import {
  KeyboardAvoidingView as RNKeyboardAvoidingView,
  type KeyboardAvoidingViewProps,
} from "react-native";
import { createRTLComponent } from "./createRTLComponent";

export const KeyboardAvoidingView =
  createRTLComponent<KeyboardAvoidingViewProps>(RNKeyboardAvoidingView, {
    additionalStyleProps: ["contentContainerStyle"],
  });
