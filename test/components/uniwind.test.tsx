import React from "react";
import { screen } from "@testing-library/react-native";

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

import { ScrollView, View } from "../../src/uniwind";
import { renderInDir, styleOf } from "../helpers";

describe("expo-rtl/uniwind", () => {
  // Uniwind's Metro resolver patches react-native primitives to understand
  // className themselves. If the raw className reached them, it would be
  // resolved a second time, unflipped, and marginStart + marginEnd would
  // both apply.
  it("resolves className, flips it for RTL and strips the raw prop", () => {
    renderInDir("rtl", <View testID="v" className="ms-4" />);
    expect(styleOf("v")).toEqual({ marginEnd: 16 });
    expect(screen.getByTestId("v").props).not.toHaveProperty("className");
  });

  it("strips and flips *ClassName props too", () => {
    renderInDir("rtl", <ScrollView testID="s" contentContainerClassName="pe-2" />);
    expect(screen.getByTestId("s").props).not.toHaveProperty(
      "contentContainerClassName"
    );
    expect(styleOf("s", "contentContainerStyle")).toEqual({ paddingStart: 8 });
  });
});
