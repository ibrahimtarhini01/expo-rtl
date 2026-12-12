import { Switch as RNSwitch, type SwitchProps } from "react-native";
import { createRTLComponent, type RTLComponent } from "./createRTLComponent";

export const Switch: RTLComponent<SwitchProps> =
  createRTLComponent<SwitchProps>(RNSwitch);
