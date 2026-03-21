import { TextInput as RNTextInput, type TextInputProps } from "react-native";
import { createRTLComponent } from "./createRTLComponent";

export const TextInput = createRTLComponent<TextInputProps>(RNTextInput, {
  isTextInput: true,
});
