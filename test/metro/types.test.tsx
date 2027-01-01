/** Compile-time checks: `npm run typecheck` fails if these props are missing. */
import React from "react";
import { Image, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import type {} from "../../src/metro-types";

it("accepts expo-rtl's props on react-native's components", () => {
  const element = (
    <View dir="ltr" noFlip>
      <Text dir="rtl" noFlip>
        a
      </Text>
      <Image flip source={{ uri: "a.png" }} />
      <Pressable dir="auto" />
      <ScrollView dir="rtl" />
      <TextInput noFlip />
      {/* @ts-expect-error not a direction */}
      <View dir="up" />
    </View>
  );
  expect(element).toBeTruthy();
});
