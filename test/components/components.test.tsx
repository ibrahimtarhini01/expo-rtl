import React from "react";
import { Animated, Image as RNImage, StyleSheet, View as RNView } from "react-native";
import { render, screen } from "@testing-library/react-native";
import {
  DirectionProvider,
  FlatList,
  Image,
  ImageBackground,
  Pressable,
  SafeAreaView,
  ScrollView,
  SectionList,
  Text,
  TextInput,
  View,
  createRTLAnimatedComponent,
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

describe("Pressable", () => {
  it.each([
    ["rtl", { paddingRight: 10, opacity: 1 }],
    ["ltr", { paddingLeft: 10, opacity: 1 }],
  ] as const)("applies a function style in %s", (dir, expected) => {
    renderInDir(
      dir,
      <Pressable testID="p" style={({ pressed }) => ({ paddingLeft: 10, opacity: pressed ? 0.5 : 1 })} />
    );
    expect(styleOf("p")).toEqual(expected);
  });
});

describe("Image and ImageBackground flip", () => {
  const style = { marginLeft: 2, transform: [{ rotate: "45deg" }, { translateX: 5 }] };
  const mirrored = {
    marginRight: 2,
    transform: [{ scaleX: -1 }, { rotate: "45deg" }, { translateX: 5 }],
  };

  it("mirrors in RTL and keeps the app's own transform", () => {
    renderInDir("rtl", <Image testID="i" flip source={{ uri: "x" }} style={style} />);
    expect(styleOf("i")).toEqual(mirrored);
  });

  it("does the same for ImageBackground's imageStyle", () => {
    renderInDir(
      "rtl",
      <ImageBackground testID="bg" flip source={{ uri: "x" }} imageStyle={style as any} />
    );
    const image = screen.UNSAFE_getByType(RNImage);
    expect(StyleSheet.flatten(image.props.style)).toMatchObject(mirrored);
  });

  it("supports string transforms and images without a style", () => {
    renderInDir(
      "rtl",
      <>
        <Image testID="string" flip source={{ uri: "x" }} style={{ transform: "rotate(45deg)" }} />
        <Image testID="bare" flip source={{ uri: "x" }} />
      </>
    );
    expect(styleOf("string")).toEqual({ transform: "scaleX(-1) rotate(45deg)" });
    expect(styleOf("bare")).toEqual({ transform: [{ scaleX: -1 }] });
  });

  it("leaves the image alone in LTR", () => {
    renderInDir("ltr", <Image testID="i" flip source={{ uri: "x" }} style={style} />);
    expect(styleOf("i")).toEqual(style);
  });
});

describe("FlatList and SectionList", () => {
  const renderItem = ({ item }: { item: number }) => <RNView testID={`item-${item}`} />;
  const rowStyle = () => StyleSheet.flatten(screen.getByTestId("item-1").parent!.parent!.props.style);
  const grid = (props?: object) => (
    <FlatList data={[1, 2]} numColumns={2} keyExtractor={String} renderItem={renderItem} {...props} />
  );

  it("lays grid rows out right to left in RTL", () => {
    renderInDir("rtl", grid());
    expect(rowStyle()).toEqual({ flexDirection: "row-reverse" });
  });

  it("flips columnWrapperStyle, but not its vertical alignItems", () => {
    renderInDir("rtl", grid({ columnWrapperStyle: { paddingLeft: 4, alignItems: "flex-start" } }));
    expect(rowStyle()).toEqual({
      flexDirection: "row-reverse",
      paddingRight: 4,
      alignItems: "flex-start",
    });
  });

  it.each([["ltr", {}], ["rtl", { noFlip: true }]] as const)("leaves grid rows alone in %s %j", (dir, props) => {
    renderInDir(dir, grid(props));
    expect(rowStyle()).toEqual({ flexDirection: "row" });
  });

  // `inverted` mirrors the whole list, padding included.
  it("does not flip contentContainerStyle of a horizontal list, which is mirrored already", () => {
    const props = { horizontal: true, contentContainerStyle: { paddingLeft: 16 }, renderItem };
    renderInDir(
      "rtl",
      <>
        <FlatList testID="flat" data={[1]} keyExtractor={String} {...props} />
        <SectionList testID="section" sections={[{ data: [2] }]} keyExtractor={String} {...props} />
      </>
    );
    for (const id of ["flat", "section"]) {
      expect(styleOf(id)).toEqual({ transform: [{ scaleX: -1 }] });
      expect(styleOf(id, "contentContainerStyle")).toEqual({ paddingLeft: 16 });
    }
  });

  it("still flips contentContainerStyle of a vertical list", () => {
    renderInDir(
      "rtl",
      <FlatList testID="f" data={[1]} keyExtractor={String} renderItem={renderItem} contentContainerStyle={{ paddingLeft: 16 }} />
    );
    expect(styleOf("f", "contentContainerStyle")).toEqual({ paddingRight: 16 });
  });
});

describe("createRTLAnimatedComponent", () => {
  it("accepts a falsy style in RTL", () => {
    const Box = createRTLAnimatedComponent(Animated.View);
    renderInDir("rtl", <Box testID="a" style={false} />);
    expect(styleOf("a")).toEqual({});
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

  it("does not flip the vertical alignItems of horizontal content", () => {
    renderInDir("rtl", <ScrollView testID="s" horizontal contentContainerStyle={{ alignItems: "flex-start" }} />);
    expect(styleOf("s", "contentContainerStyle")).toEqual({
      alignItems: "flex-start",
      flexDirection: "row-reverse",
    });
  });
});
