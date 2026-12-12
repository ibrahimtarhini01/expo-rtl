// Components (drop-in replacements for React Native)
export { View } from "./components/View";
export { Text } from "./components/Text";
export { ScrollView } from "./components/ScrollView";
export { TextInput } from "./components/TextInput";
export { FlatList } from "./components/FlatList";
export { SectionList } from "./components/SectionList";
export { VirtualizedList } from "./components/VirtualizedList";
export { Pressable } from "./components/Pressable";
export { TouchableOpacity } from "./components/TouchableOpacity";
export { TouchableHighlight } from "./components/TouchableHighlight";
export { TouchableWithoutFeedback } from "./components/TouchableWithoutFeedback";
export { Image } from "./components/Image";
export { ImageBackground } from "./components/ImageBackground";
export { SafeAreaView } from "./components/SafeAreaView";
export { KeyboardAvoidingView } from "./components/KeyboardAvoidingView";
export { Modal } from "./components/Modal";
export { Switch } from "./components/Switch";
export { ActivityIndicator } from "./components/ActivityIndicator";
export { Button } from "./components/Button";
export { TouchableNativeFeedback } from "./components/TouchableNativeFeedback";
export { DrawerLayoutAndroid } from "./components/DrawerLayoutAndroid";
export { RefreshControl } from "./components/RefreshControl";

// Context and hooks
export { DirectionProvider, useDirection } from "./context/DirectionContext";
export { useRTL } from "./hooks/useRTL";
export type { UseRTLReturn } from "./hooks/useRTL";
export { useIsRTL } from "./hooks/useIsRTL";

// i18n
export { RTLProvider } from "./i18n/I18nProvider";
export type { RTLProviderProps } from "./i18n/I18nProvider";
export { directionForLocale } from "./i18n/localeDirection";
export { translate } from "./i18n/translate";
export { formatNumber, formatDate } from "./i18n/formatting";
export { buildFallbackChain } from "./i18n/buildFallbackChain";
export { detectDeviceLocale } from "./i18n/detectLocale";

// Factory (for wrapping custom/third-party components)
export { createRTLComponent } from "./components/createRTLComponent";
export type { RTLComponent } from "./components/createRTLComponent";
export { createRTLAnimatedComponent } from "./components/createRTLAnimatedComponent";

// Utilities
export { flipStyle } from "./transform/flipStyle";
export { resolveStyle } from "./transform/resolveStyle";

// Types
export type { Direction, DirectionProp } from "./types";
export type { TranslationMap, TranslationValue, Translations, DotPaths, TranslationKeys } from "./i18n/types";
