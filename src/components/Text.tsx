import { Text as RNText, type TextProps } from "react-native";
import { createRTLComponent } from "./createRTLComponent";

export const Text = createRTLComponent<TextProps>(RNText, { isTextLike: true });
