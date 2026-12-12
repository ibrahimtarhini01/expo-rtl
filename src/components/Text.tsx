import { Text as RNText, type TextProps } from "react-native";
import { createRTLComponent, type RTLComponent } from "./createRTLComponent";

export const Text: RTLComponent<TextProps> =
  createRTLComponent<TextProps>(RNText, { isTextLike: true });
