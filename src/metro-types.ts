/**
 * Adds expo-rtl's props to React Native's own component types, for apps that
 * import the components from "react-native" through `withExpoRTL`:
 *
 *   // expo-rtl-env.d.ts
 *   /// <reference types="expo-rtl/metro-types" />
 */
import type { DirectionProp } from "./types";

declare module "react-native" {
  interface ViewProps {
    /** expo-rtl: direction of this component and its children. */
    dir?: DirectionProp;
    /** expo-rtl: don't flip this component's own styles. */
    noFlip?: boolean;
  }
  interface TextProps {
    /** expo-rtl: direction of this component and its children. */
    dir?: DirectionProp;
    /** expo-rtl: don't flip this component's own styles. */
    noFlip?: boolean;
  }
  interface ImagePropsBase {
    /** expo-rtl: mirror the image in RTL. */
    flip?: boolean;
  }
}
