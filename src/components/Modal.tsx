import { Modal as RNModal, type ModalProps } from "react-native";
import { createRTLComponent } from "./createRTLComponent";

export const Modal = createRTLComponent<ModalProps>(RNModal);
