import React from "react";
import { render, screen } from "@testing-library/react-native";
import { renderInDir, styleOf } from "../helpers";

jest.mock("expo-rtl", () => jest.requireActual("../../src"), { virtual: true });

const ReactNative = require("react-native");
const ExpoRTL = require("../../src");
const Replacement = require("../../src/metro/react-native");

describe("react-native replacement", () => {
  // Reading every export triggers React Native's deprecation warnings
  beforeEach(() => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
  });

  it("exports expo-rtl's components and React Native's everything else", () => {
    expect(Replacement.View).toBe(ExpoRTL.View);
    expect(Replacement.FlatList).toBe(ExpoRTL.FlatList);
    expect(Replacement.StyleSheet).toBe(ReactNative.StyleSheet);
    expect(Replacement.Platform).toBe(ReactNative.Platform);
    expect(Replacement.SafeAreaView).toBe(ReactNative.SafeAreaView);
    expect(Object.keys(Replacement).sort()).toEqual(Object.keys(ReactNative).sort());
  });

  it("works when React Native's exports can't be redefined, as on web", () => {
    const original = {};
    const StyleSheet = {};
    const web = Object.defineProperties(
      {},
      {
        View: { enumerable: true, get: () => original },
        StyleSheet: { enumerable: true, get: () => StyleSheet },
      }
    );
    jest.isolateModules(() => {
      jest.doMock("react-native", () => web);
      jest.doMock("expo-rtl", () => ({ View: ExpoRTL.View }), { virtual: true });
      const replacement = require("../../src/metro/react-native");
      expect(Object.keys(replacement)).toEqual(["View", "StyleSheet"]);
      expect(replacement.View).not.toBe(original);
      expect(replacement.StyleSheet).toBe(StyleSheet);
    });
    jest.dontMock("react-native");
  });

  it("replaces every expo-rtl component React Native also has, except SafeAreaView", () => {
    const shared = Object.keys(ExpoRTL).filter(
      (name) => /^[A-Z]/.test(name) && name in ReactNative && name !== "SafeAreaView"
    );
    expect(shared.length).toBe(21);
    for (const name of shared) expect([name, Replacement[name]]).toEqual([name, ExpoRTL[name]]);
  });

  it("does not load React Native's exports until they are read", () => {
    jest.isolateModules(() => {
      const read = jest.fn();
      jest.doMock("react-native", () => ({
        get Risky() {
          read();
          return 1;
        },
      }));
      jest.doMock("expo-rtl", () => ({}), { virtual: true });
      const isolated = require("../../src/metro/react-native");
      expect(read).not.toHaveBeenCalled();
      expect(isolated.Risky).toBe(1);
    });
    jest.dontMock("react-native");
  });

  it("keeps static methods such as Image.getSize", () => {
    expect(typeof ReactNative.Image.getSize).toBe("function");
    expect(Replacement.Image.getSize).toBe(ReactNative.Image.getSize);
    expect(Replacement.Image.resolveAssetSource).toBe(ReactNative.Image.resolveAssetSource);
    expect(Replacement.TextInput.State).toBe(ReactNative.TextInput.State);
  });

  it("flips styles by the provider's direction", () => {
    const { View } = Replacement;
    renderInDir("rtl", <View testID="v" style={{ flexDirection: "row", marginLeft: 8 }} />);
    expect(styleOf("v")).toEqual({ flexDirection: "row-reverse", marginRight: 8 });
  });
});

describe("components outside a provider", () => {
  const { View, Button } = ExpoRTL;

  it("render unflipped and warn once instead of throwing", () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    render(
      <View testID="v" style={{ marginLeft: 8 }}>
        <Button title="Retry" onPress={() => {}} />
      </View>
    );
    expect(styleOf("v")).toEqual({ marginLeft: 8 });
    expect(screen.getByText("Retry")).toBeTruthy();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toMatch(/outside RTLProvider/);
  });
});
