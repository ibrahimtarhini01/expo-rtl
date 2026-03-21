import {
  TouchableHighlight as RNTouchableHighlight,
  type TouchableHighlightProps,
} from "react-native";
import { createRTLComponent } from "./createRTLComponent";

export const TouchableHighlight =
  createRTLComponent<TouchableHighlightProps>(RNTouchableHighlight);
