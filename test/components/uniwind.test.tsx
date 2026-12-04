import React from "react";
import { StyleSheet } from "react-native";
import { render, screen } from "@testing-library/react-native";

/**
 * Minimal stand-in for Uniwind's `withUniwind()` in auto mode: resolves
 * `className` -> `style` and `fooClassName` -> `fooStyle`, and — like the
 * real HOC — forwards the original class-name props too. Only `ms-4` and
 * `pe-2` are known utilities, which is all these tests need.
 */
jest.mock("uniwind", () => {
  const React = require("react");
  const UTILITIES: Record<string, object> = {
    "ms-4": { marginStart: 16 },
    "pe-2": { paddingEnd: 8 },
  };
  const resolve = (cls: string) =>
    Object.assign({}, ...cls.split(/\s+/).map((c) => UTILITIES[c] ?? {}));
  return {
    withUniwind: (Component: any) =>
      React.forwardRef((props: any, ref: any) => {
        const resolved: Record<string, unknown> = {};
        for (const key of Object.keys(props)) {
          if (key === "className") resolved.style = [resolve(props[key]), props.style];
          else if (key.endsWith("ClassName")) {
            const styleKey = key.replace(/ClassName$/, "Style");
            resolved[styleKey] = [resolve(props[key]), props[styleKey]];
          }
        }
        return React.createElement(Component, { ...props, ...resolved, ref });
      }),
  };
});

import { DirectionProvider } from "../../src";
import { ScrollView, View } from "../../src/uniwind";

describe("expo-rtl/uniwind", () => {
  it("resolves className then flips it for RTL", () => {
    render(
      <DirectionProvider dir="rtl">
        <View testID="v" className="ms-4" />
      </DirectionProvider>
    );
    expect(StyleSheet.flatten(screen.getByTestId("v").props.style)).toEqual({
      marginEnd: 16,
    });
  });

  // Uniwind's Metro resolver patches react-native primitives to understand
  // className themselves. If the raw className reached them, it would be
  // resolved a second time, unflipped, and marginStart + marginEnd would
  // both apply.
  it("strips className before it reaches the underlying component", () => {
    render(
      <DirectionProvider dir="rtl">
        <View testID="v" className="ms-4" />
      </DirectionProvider>
    );
    expect(screen.getByTestId("v").props).not.toHaveProperty("className");
  });

  it("strips and flips *ClassName props too", () => {
    render(
      <DirectionProvider dir="rtl">
        <ScrollView testID="s" contentContainerClassName="pe-2" />
      </DirectionProvider>
    );
    const props = screen.getByTestId("s").props;
    expect(props).not.toHaveProperty("contentContainerClassName");
    expect(StyleSheet.flatten(props.contentContainerStyle)).toEqual({
      paddingStart: 8,
    });
  });
});
