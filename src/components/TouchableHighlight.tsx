import {
  TouchableHighlight as RNTouchableHighlight,
  type TouchableHighlightProps,
} from "react-native";
import { createRTLComponent, type RTLComponent } from "./createRTLComponent";

export const TouchableHighlight: RTLComponent<TouchableHighlightProps> =
  createRTLComponent<TouchableHighlightProps>(RNTouchableHighlight);
