/**
 * NativeWind integration for expo-rtl.
 *
 * Import this file as a side-effect to register wrapped components
 * with NativeWind's cssInterop, so `className` resolves to `style`:
 *
 *   import "expo-rtl/nativewind";
 */

import { cssInterop } from "react-native-css-interop";
import { View } from "../components/View";
import { Text } from "../components/Text";
import { ScrollView } from "../components/ScrollView";
import { TextInput } from "../components/TextInput";
import { FlatList } from "../components/FlatList";
import { SectionList } from "../components/SectionList";
import { Pressable } from "../components/Pressable";
import { TouchableOpacity } from "../components/TouchableOpacity";
import { TouchableHighlight } from "../components/TouchableHighlight";
import { TouchableWithoutFeedback } from "../components/TouchableWithoutFeedback";
import { Image } from "../components/Image";
import { ImageBackground } from "../components/ImageBackground";
import { SafeAreaView } from "../components/SafeAreaView";
import { KeyboardAvoidingView } from "../components/KeyboardAvoidingView";
import { Modal } from "../components/Modal";
import { Switch } from "../components/Switch";
import { ActivityIndicator } from "../components/ActivityIndicator";
import { VirtualizedList } from "../components/VirtualizedList";
import { TouchableNativeFeedback } from "../components/TouchableNativeFeedback";
import { DrawerLayoutAndroid } from "../components/DrawerLayoutAndroid";
import { RefreshControl } from "../components/RefreshControl";

cssInterop(View, { className: "style" });
cssInterop(Text, { className: "style" });
cssInterop(ScrollView, {
  className: "style",
  contentContainerClassName: "contentContainerStyle",
});
cssInterop(TextInput, { className: "style" });
cssInterop(FlatList, {
  className: "style",
  contentContainerClassName: "contentContainerStyle",
  columnWrapperClassName: "columnWrapperStyle",
});
cssInterop(SectionList, {
  className: "style",
  contentContainerClassName: "contentContainerStyle",
});
cssInterop(VirtualizedList, {
  className: "style",
  contentContainerClassName: "contentContainerStyle",
});
cssInterop(Pressable, { className: "style" });
cssInterop(TouchableOpacity, { className: "style" });
cssInterop(TouchableHighlight, { className: "style" });
cssInterop(TouchableWithoutFeedback, { className: "style" });
cssInterop(Image, { className: "style" });
cssInterop(ImageBackground, { className: "style" });
cssInterop(SafeAreaView, { className: "style" });
cssInterop(KeyboardAvoidingView, { className: "style" });
cssInterop(Modal, { className: "style" });
cssInterop(Switch, { className: "style" });
cssInterop(ActivityIndicator, { className: "style" });
cssInterop(TouchableNativeFeedback, { className: "style" });
cssInterop(DrawerLayoutAndroid, { className: "style" });
cssInterop(RefreshControl, { className: "style" });
