import { Pressable as RNPressable, type PressableProps } from "react-native";
import { createRTLComponent, type RTLComponent } from "./createRTLComponent";

export const Pressable: RTLComponent<PressableProps> =
  createRTLComponent<PressableProps>(RNPressable);
