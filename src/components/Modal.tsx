import { Modal as RNModal, type ModalProps } from "react-native";
import { createRTLComponent, type RTLComponent } from "./createRTLComponent";

export const Modal: RTLComponent<ModalProps> =
  createRTLComponent<ModalProps>(RNModal);
