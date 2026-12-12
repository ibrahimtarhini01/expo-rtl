import { TextInput as RNTextInput, type TextInputProps } from "react-native";
import { createRTLComponent, type RTLComponent } from "./createRTLComponent";

export const TextInput: RTLComponent<TextInputProps> =
  createRTLComponent<TextInputProps>(RNTextInput, {
  isTextInput: true,
});
