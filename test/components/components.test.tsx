import React from "react";
import { StyleSheet } from "react-native";
import { render, screen } from "@testing-library/react-native";
import {
  DirectionProvider,
  ScrollView,
  Text,
  TextInput,
  View,
  useDirection,
} from "../../src";

const styleOf = (testID: string) =>
  StyleSheet.flatten(screen.getByTestId(testID).props.style) ?? {};

const inDir = (dir: "ltr" | "rtl", el: React.ReactElement) =>
  render(<DirectionProvider dir={dir}>{el}</DirectionProvider>);

describe("View", () => {
  it("flips styles in RTL", () => {
    inDir("rtl", <View testID="v" style={{ marginLeft: 4, flexDirection: "row" }} />);
    expect(styleOf("v")).toEqual({ marginRight: 4, flexDirection: "row-reverse" });
  });

  it("leaves styles alone in LTR", () => {
    inDir("ltr", <View testID="v" style={{ marginLeft: 4, flexDirection: "row" }} />);
    expect(styleOf("v")).toEqual({ marginLeft: 4, flexDirection: "row" });
  });

  it("noFlip opts this component out, but not its children", () => {
    inDir(
      "rtl",
      <View testID="parent" noFlip style={{ paddingLeft: 1 }}>
        <View testID="child" style={{ paddingLeft: 2 }} />
      </View>
    );
    expect(styleOf("parent")).toEqual({ paddingLeft: 1 });
    expect(styleOf("child")).toEqual({ paddingRight: 2 });
  });

  it("dir prop overrides the inherited direction for the subtree", () => {
    inDir(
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
    inDir("rtl", <View testID="v" dir="rtl" noFlip />);
    const props = screen.getByTestId("v").props;
    expect(props).not.toHaveProperty("dir");
    expect(props).not.toHaveProperty("noFlip");
  });
});

describe("DirectionProvider", () => {
  const Probe = () => <Text testID="probe">{useDirection()}</Text>;

  it("resolves direction from lang", () => {
    render(
      <DirectionProvider lang="ar-EG">
        <Probe />
      </DirectionProvider>
    );
    expect(screen.getByTestId("probe")).toHaveTextContent("rtl");
  });

  it("dir takes precedence over lang", () => {
    render(
      <DirectionProvider dir="ltr" lang="ar">
        <Probe />
      </DirectionProvider>
    );
    expect(screen.getByTestId("probe")).toHaveTextContent("ltr");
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
    (console.error as jest.Mock).mockRestore();
  });
});

describe("Text", () => {
  it("injects writingDirection and a default textAlign", () => {
    inDir("rtl", <Text testID="t">مرحبا</Text>);
    expect(styleOf("t")).toEqual({ writingDirection: "rtl", textAlign: "right" });
  });

  it("keeps an explicit textAlign (flipped)", () => {
    inDir("rtl", <Text testID="t" style={{ textAlign: "left" }}>x</Text>);
    expect(styleOf("t")).toEqual({ writingDirection: "rtl", textAlign: "right" });
  });

  it("uses LTR defaults in LTR", () => {
    inDir("ltr", <Text testID="t">hi</Text>);
    expect(styleOf("t")).toEqual({ writingDirection: "ltr", textAlign: "left" });
  });
});

describe("TextInput", () => {
  // Changing writingDirection at runtime on a native TextInput makes its text
  // disappear until refocus, so it must never be set.
  it.each(["ltr", "rtl"] as const)("never receives writingDirection (%s)", (dir) => {
    inDir(dir, <TextInput testID="i" style={{ marginLeft: 2 }} />);
    expect(styleOf("i")).not.toHaveProperty("writingDirection");
  });

  it("still gets a direction-aware default textAlign", () => {
    inDir("rtl", <TextInput testID="i" />);
    expect(styleOf("i")).toEqual({ textAlign: "right" });
  });
});

describe("ScrollView", () => {
  it("reverses horizontal content in RTL", () => {
    inDir(
      "rtl",
      <ScrollView testID="s" horizontal contentContainerStyle={{ paddingLeft: 8 }} />
    );
    const content = StyleSheet.flatten(
      screen.getByTestId("s").props.contentContainerStyle
    );
    expect(content).toEqual({ paddingRight: 8, flexDirection: "row-reverse" });
  });

  it("does not reverse vertical content", () => {
    inDir("rtl", <ScrollView testID="s" contentContainerStyle={{ paddingLeft: 8 }} />);
    const content = StyleSheet.flatten(
      screen.getByTestId("s").props.contentContainerStyle
    );
    expect(content).toEqual({ paddingRight: 8 });
  });
});
