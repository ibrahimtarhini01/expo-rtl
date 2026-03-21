import { Pressable as RNPressable, type PressableProps } from "react-native";
import { createRTLComponent } from "./createRTLComponent";

export const Pressable = createRTLComponent<PressableProps>(RNPressable);
