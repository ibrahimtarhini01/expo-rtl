import { Switch as RNSwitch, type SwitchProps } from "react-native";
import { createRTLComponent } from "./createRTLComponent";

export const Switch = createRTLComponent<SwitchProps>(RNSwitch);
