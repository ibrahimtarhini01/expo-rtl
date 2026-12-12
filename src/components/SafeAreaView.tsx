import React from "react";
import { View } from "react-native";
import type { SafeAreaViewProps } from "react-native-safe-area-context";
import { createRTLComponent } from "./createRTLComponent";

/**
 * `react-native-safe-area-context` is an optional peer dependency, so it is
 * loaded with a guarded `require()`: a top-level import would make every app
 * that imports `expo-rtl` fail to bundle without it, even apps that never
 * render a SafeAreaView.
 */
function loadSafeAreaContextView(): React.ComponentType<SafeAreaViewProps> | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    return require("react-native-safe-area-context").SafeAreaView ?? null;
  } catch {
    return null;
  }
}

let coreSafeAreaView: React.ComponentType<any> | undefined;

/**
 * Used when `react-native-safe-area-context` is not installed: React Native's
 * own SafeAreaView (deprecated since RN 0.81, iOS-only insets), or a plain View
 * once React Native removes it. It is looked up on first render rather than at
 * import, so apps that never render SafeAreaView never see React Native's
 * deprecation warning. `edges` and `mode` only mean something to
 * safe-area-context, so they are dropped.
 */
const FallbackSafeAreaView = React.forwardRef<unknown, SafeAreaViewProps>(
  ({ edges: _edges, mode: _mode, ...props }, ref) => {
    if (coreSafeAreaView === undefined) {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      coreSafeAreaView = require("react-native").SafeAreaView ?? View;
    }
    return React.createElement(coreSafeAreaView!, { ...props, ref });
  }
);
FallbackSafeAreaView.displayName = "SafeAreaView";

export const SafeAreaView = createRTLComponent<SafeAreaViewProps>(
  loadSafeAreaContextView() ?? FallbackSafeAreaView
);
