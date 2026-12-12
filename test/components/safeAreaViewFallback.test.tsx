import React from "react";
import { screen } from "@testing-library/react-native";
import { SafeAreaView } from "../../src";
import { renderInDir, styleOf } from "../helpers";

// Simulates an app that doesn't have the optional peer dependency installed.
jest.mock("react-native-safe-area-context", () => {
  throw new Error("Cannot find module 'react-native-safe-area-context'");
});

const DEPRECATION_WARNING = expect.stringContaining("SafeAreaView has been deprecated");

describe("SafeAreaView without react-native-safe-area-context", () => {
  it("importing expo-rtl doesn't touch React Native's deprecated SafeAreaView", () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    jest.isolateModules(() => require("../../src"));
    expect(warn).not.toHaveBeenCalledWith(DEPRECATION_WARNING);
  });

  it("falls back to React Native's SafeAreaView on render and still flips styles", () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    renderInDir(
      "rtl",
      <SafeAreaView testID="sa" edges={["top"]} style={{ paddingLeft: 4 }} />
    );
    expect(styleOf("sa")).toEqual({ paddingRight: 4 });
    expect(screen.getByTestId("sa").props.edges).toBeUndefined();
    expect(warn).toHaveBeenCalledWith(DEPRECATION_WARNING);
  });
});
