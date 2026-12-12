import React from "react";
import { render, screen } from "@testing-library/react-native";
import {
  DirectionProvider,
  SafeAreaView,
  ScrollView,
  Text,
  TextInput,
  View,
  useDirection,
} from "../../src";
import type { DirectionProviderProps } from "../../src/context/DirectionContext";
import { renderInDir, styleOf } from "../helpers";

describe("View", () => {
  it.each([
    ["rtl", { marginRight: 4, flexDirection: "row-reverse" }],
    ["ltr", { marginLeft: 4, flexDirection: "row" }],
  ] as const)("styles in %s", (dir, expected) => {
    renderInDir(dir, <View testID="v" style={{ marginLeft: 4, flexDirection: "row" }} />);
    expect(styleOf("v")).toEqual(expected);
  });

  it("noFlip opts this component out, but not its children", () => {
    renderInDir(
      "rtl",
      <View testID="parent" noFlip style={{ paddingLeft: 1 }}>
        <View testID="child" style={{ paddingLeft: 2 }} />
      </View>
    );
    expect(styleOf("parent")).toEqual({ paddingLeft: 1 });
    expect(styleOf("child")).toEqual({ paddingRight: 2 });
  });

  it("dir prop overrides the inherited direction for the subtree", () => {
    renderInDir(
      "rtl",
      <View testID="outer" style={{ left: 1 }}>
        <View testID="ltrBox" dir="ltr" style={{ left: 2 }}>
          <View testID="inner" style={{ left: 3 }} />
        </View>
      </View>
    );
    expect(styleOf("outer")).toEqual({ right: 1 });
    expect(styleOf("ltrBox")).toEqual({ left: 2 });
    expect(styleOf("inner")).toEqual({ left: 3 });
  });

  it("does not forward dir/noFlip to the native view", () => {
    renderInDir("rtl", <View testID="v" dir="rtl" noFlip />);
    const props = screen.getByTestId("v").props;
    expect(props).not.toHaveProperty("dir");
    expect(props).not.toHaveProperty("noFlip");
  });
});

describe("DirectionProvider", () => {
  const Probe = () => <Text testID="probe">{useDirection()}</Text>;
  const probeDirection = (props: Omit<DirectionProviderProps, "children">) => {
    render(
      <DirectionProvider {...props}>
        <Probe />
      </DirectionProvider>
    );
    return screen.getByTestId("probe");
  };

  it("resolves direction from lang", () => {
    expect(probeDirection({ lang: "ar-EG" })).toHaveTextContent("rtl");
  });

  it("dir takes precedence over lang", () => {
    expect(probeDirection({ dir: "ltr", lang: "ar" })).toHaveTextContent("ltr");
  });

  it("nested providers override the parent; bare providers inherit", () => {
    render(
      <DirectionProvider dir="rtl">
        <DirectionProvider>
          <Probe />
        </DirectionProvider>
      </DirectionProvider>
    );
    expect(screen.getByTestId("probe")).toHaveTextContent("rtl");
  });

  it("useDirection throws outside a provider", () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<Probe />)).toThrow(/No DirectionProvider found/);
  });
});

describe("Text", () => {
  it("injects writingDirection and a default textAlign", () => {
    renderInDir("rtl", <Text testID="t">مرحبا</Text>);
    expect(styleOf("t")).toEqual({ writingDirection: "rtl", textAlign: "right" });
  });

  it("keeps an explicit textAlign (flipped)", () => {
    renderInDir("rtl", <Text testID="t" style={{ textAlign: "left" }}>x</Text>);
    expect(styleOf("t")).toEqual({ writingDirection: "rtl", textAlign: "right" });
  });

  it("uses LTR defaults in LTR", () => {
    renderInDir("ltr", <Text testID="t">hi</Text>);
    expect(styleOf("t")).toEqual({ writingDirection: "ltr", textAlign: "left" });
  });
});

describe("TextInput", () => {
  // Changing writingDirection at runtime on a native TextInput makes its text
  // disappear until refocus, so it must never be set.
  it.each(["ltr", "rtl"] as const)("never receives writingDirection (%s)", (dir) => {
    renderInDir(dir, <TextInput testID="i" style={{ marginLeft: 2 }} />);
    expect(styleOf("i")).not.toHaveProperty("writingDirection");
  });

  it("still gets a direction-aware default textAlign", () => {
    renderInDir("rtl", <TextInput testID="i" />);
    expect(styleOf("i")).toEqual({ textAlign: "right" });
  });
});

describe("SafeAreaView", () => {
  it("wraps react-native-safe-area-context's SafeAreaView and flips styles", () => {
    renderInDir("rtl", <SafeAreaView testID="sa" style={{ paddingLeft: 4 }} />);
    expect(styleOf("sa")).toEqual({ paddingRight: 4 });
    expect(screen.getByTestId("sa").type).toBe("RNCSafeAreaView");
  });
});

describe("ScrollView", () => {
  it.each([
    [true, { paddingRight: 8, flexDirection: "row-reverse" }],
    [false, { paddingRight: 8 }],
  ])("horizontal=%s: reverses content only when horizontal", (horizontal, expected) => {
    renderInDir(
      "rtl",
      <ScrollView
        testID="s"
        horizontal={horizontal}
        contentContainerStyle={{ paddingLeft: 8 }}
      />
    );
    expect(styleOf("s", "contentContainerStyle")).toEqual(expected);
  });
});
