import React from "react";
import { Animated, FlatList as RNFlatList, I18nManager, Platform, StyleSheet, View as RNView } from "react-native";
import { act, screen } from "@testing-library/react-native";
import {
  DirectionProvider,
  FlatList,
  Image,
  Pressable,
  ScrollView,
  SectionList,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
  VirtualizedList,
  createRTLAnimatedComponent,
  flipStyle,
  resolveStyle,
} from "../../src";
import { renderInDir, styleOf } from "../helpers";

// An Arabic phone on Expo SDK 58+: React Native itself lays the app out RTL
// (I18nManager.isRTL) and mirrors styles, so expo-rtl must not mirror them again.
// What React Native does with these styles was checked against its own Yoga.
beforeEach(() => {
  jest.replaceProperty(I18nManager, "isRTL", true);
});

// Inside another component, as most are: the outermost one also sets `direction`
const renderInRTL = (el: React.ReactElement) => renderInDir("rtl", <View>{el}</View>);

const mirror = { transform: [{ scaleX: -1 }] };
const row = { flexDirection: "row", marginLeft: 4, paddingStart: 2, left: 1 } as const;

describe("RTL component in native RTL", () => {
  it("leaves layout styles to React Native", () => {
    renderInRTL(<View testID="v" style={row} />);
    expect(styleOf("v")).toEqual(row);
  });

  it("still negates transforms, which React Native never mirrors", () => {
    renderInRTL(<View testID="v" style={{ transform: [{ translateX: 5 }, { scale: 2 }] }} />);
    expect(styleOf("v")).toEqual({ transform: [{ translateX: -5 }, { scale: 2 }] });
  });

  it("mirrors a flip image in place, before the transform the app wrote", () => {
    const style = { left: 3, transform: [{ translateX: 5 }] };
    renderInDir("ltr", <View><Image testID="i" dir="rtl" flip source={{ uri: "x" }} style={style} /></View>);
    expect(styleOf("i").transform).toEqual([{ translateX: -3 }, { scaleX: -1 }, { translateX: 5 }]);
  });

  it("resolves function styles", () => {
    renderInRTL(<Pressable testID="p" style={({ pressed }) => [row, pressed && { opacity: 0 }]} />);
    expect(styleOf("p")).toEqual(row);
    renderInDir("ltr", <Pressable testID="q" style={() => ({ marginLeft: 1 })} />);
    expect(styleOf("q")).toEqual({ marginLeft: 1, direction: "ltr" });
  });

  it("still mirrors flip images", () => {
    renderInRTL(<Image testID="i" flip source={{ uri: "x" }} />);
    expect(styleOf("i").transform).toEqual([{ scaleX: -1 }]);
  });

  // iOS draws borderLeftWidth on the left even where it reserves the space on the right
  it.each([
    ["ios", { borderStartWidth: 3, borderEndWidth: 1, borderLeftColor: "red" }],
    ["android", { borderLeftWidth: 3, borderRightWidth: 1, borderLeftColor: "red" }],
  ] as const)("border widths on %s", (os, expected) => {
    jest.replaceProperty(Platform, "OS", os);
    renderInRTL(
      <View
        testID="v"
        style={{ borderLeftWidth: 3, borderRightWidth: 1, borderLeftColor: "red" }}
      />
    );
    expect(styleOf("v")).toEqual(expected);
  });

  // Android keeps drawing the old corners unless a radius changes with the direction
  it.each([
    ["android", 8.001],
    ["ios", 8],
  ] as const)("changes a radius with the direction on %s", (os, inRTL) => {
    jest.replaceProperty(Platform, "OS", os);
    const style = { borderRadius: 8, borderTopLeftRadius: 8, borderBottomEndRadius: "50%" } as const;
    renderInRTL(
      <>
        <View testID="rtl" style={style} />
        <View testID="ltr" dir="ltr" style={style} />
      </>
    );
    expect(styleOf("rtl")).toEqual({ ...style, borderRadius: inRTL, borderTopLeftRadius: inRTL });
    expect(styleOf("ltr")).toMatchObject(style);
  });

  it("an undefined borderLeftWidth doesn't erase borderStartWidth", () => {
    renderInRTL(<View testID="v" style={{ borderLeftWidth: undefined, borderStartWidth: 8 }} />);
    expect(styleOf("v").borderStartWidth).toBe(8);
  });

  it("flips left/right itself when the app turned React Native's swap off", () => {
    jest.replaceProperty(I18nManager, "doLeftAndRightSwapInRTL", false);
    renderInRTL(
      <View testID="v" style={{ ...row, borderTopLeftRadius: 3, marginRight: 6 }} />
    );
    expect(styleOf("v")).toEqual({
      flexDirection: "row",
      paddingStart: 2,
      right: 1,
      marginRight: 4,
      marginLeft: 6,
      borderTopRightRadius: 3,
    });
  });
});

describe("LTR component in native RTL (English on an Arabic phone)", () => {
  it("sets direction once, on the outermost component", () => {
    renderInDir(
      "ltr",
      <View testID="outer" style={{ flexDirection: "row", paddingLeft: 4 }}>
        <View testID="inner" style={row} />
      </View>
    );
    expect(styleOf("outer")).toEqual({ direction: "ltr", flexDirection: "row", paddingLeft: 4 });
    expect(styleOf("inner")).toEqual(row);
  });

  it("the outermost component sets direction even in RTL, in case a plain view set another", () => {
    renderInDir(
      "rtl",
      <View testID="outer" style={row}>
        <View testID="inner" />
      </View>
    );
    expect(styleOf("outer")).toEqual({ ...row, direction: "rtl" });
    expect(styleOf("inner")).toEqual({});
  });

  it("sets direction on a component without a style", () => {
    renderInDir("ltr", <View testID="v" />);
    expect(styleOf("v")).toEqual({ direction: "ltr" });
  });

  it("supports nested directions and noFlip", () => {
    renderInDir(
      "rtl",
      <View testID="rtl">
        <View testID="ltr" dir="ltr">
          <View testID="rtlAgain" dir="rtl" />
        </View>
        <View testID="noFlip" noFlip>
          <View testID="child" />
        </View>
      </View>
    );
    expect(styleOf("rtl")).toEqual({ direction: "rtl" });
    expect(styleOf("ltr")).toEqual({ direction: "ltr" });
    expect(styleOf("rtlAgain")).toEqual({ direction: "rtl" });
    expect(styleOf("noFlip")).toEqual({ direction: "ltr" });
    expect(styleOf("child")).toEqual({ direction: "rtl" });
  });

  it("lets children set the direction when the component ignores its style", () => {
    renderInDir(
      "ltr",
      <TouchableWithoutFeedback>
        <View testID="v" />
      </TouchableWithoutFeedback>
    );
    expect(styleOf("v")).toEqual({ direction: "ltr" });
  });

  it("keeps the children mounted when the language changes", () => {
    const mounted = jest.fn();
    const Child = () => {
      React.useEffect(() => void mounted(), []);
      return null;
    };
    const tree = (dir: "ltr" | "rtl") => (
      <DirectionProvider dir={dir}>
        <View testID="v">
          <Child />
        </View>
      </DirectionProvider>
    );
    const { rerender } = renderInDir("ltr", tree("ltr"));
    rerender(<DirectionProvider dir="ltr">{tree("rtl")}</DirectionProvider>);
    expect(styleOf("v")).toEqual({ direction: "rtl" });
    expect(mounted).toHaveBeenCalledTimes(1);
  });

  describe("placement inside an RTL parent", () => {
    const place = (style: React.ComponentProps<typeof View>["style"]) => {
      renderInRTL(<View testID="v" dir="ltr" style={style} />);
      const { direction, ...rest } = styleOf("v");
      expect(direction).toBe("ltr");
      return rest;
    };

    it("keeps plain margins", () => {
      expect(place({ marginLeft: 7, marginRight: 3 })).toEqual({ marginLeft: 7, marginRight: 3 });
    });

    it("treats inline start and end like start and end", () => {
      renderInDir("rtl", <View><View testID="v" dir="ltr" style={{ position: "absolute", insetInlineStart: 3, marginInlineEnd: 2 }} /></View>);
      expect(styleOf("v")).toMatchObject({ insetInlineEnd: 3, marginInlineStart: 2 });
    });

    it("swaps auto margins", () => {
      expect(place({ marginLeft: "auto" })).toEqual({ marginRight: "auto" });
    });

    it("swaps the offsets and margins of an absolute component, not its padding", () => {
      expect(place({ position: "absolute", left: 5, end: 1, marginLeft: 7, paddingLeft: 2 })).toEqual(
        { position: "absolute", right: 5, start: 1, marginRight: 7, paddingLeft: 2 }
      );
    });

    it("turns a relative offset into a translation", () => {
      expect(place({ left: 5, top: 1, transform: [{ scale: 2 }] })).toEqual({
        top: 1,
        transform: [{ translateX: 5 }, { scale: 2 }],
      });
    });

    it("measures a relative right offset leftwards", () => {
      expect(place({ right: 5 })).toEqual({ transform: [{ translateX: -5 }] });
    });
  });
});

describe("text in native RTL", () => {
  it("Text gets the alignment React Native resolves to its own side", () => {
    // React Native renders a Text's "left" on the right when it is laid out RTL
    renderInRTL(<Text testID="t">نص</Text>);
    expect(styleOf("t")).toEqual({ writingDirection: "rtl", textAlign: "left" });
  });

  it("Text in LTR and noFlip Text are laid out LTR, so sides are physical", () => {
    renderInDir("ltr", <Text testID="t">text</Text>);
    expect(styleOf("t")).toEqual({ direction: "ltr", writingDirection: "ltr", textAlign: "left" });
    renderInRTL(<Text testID="n" noFlip>نص</Text>);
    expect(styleOf("n")).toEqual({ direction: "ltr", writingDirection: "rtl", textAlign: "right" });
  });

  it("TextInput keeps flipping textAlign, which React Native doesn't mirror", () => {
    renderInRTL(<TextInput testID="a" />);
    expect(styleOf("a")).toEqual({ textAlign: "right" });
    renderInRTL(<TextInput testID="b" style={{ textAlign: "right" }} />);
    expect(styleOf("b")).toEqual({ textAlign: "left" });
  });
});

describe("scrolling components in native RTL", () => {
  it("horizontal ScrollView doesn't reverse its content a second time", () => {
    renderInRTL(
      <ScrollView testID="s" horizontal contentContainerStyle={{ paddingLeft: 3 }} />
    );
    expect(styleOf("s", "contentContainerStyle")).toEqual({ paddingLeft: 3 });
  });

  // Their JavaScript assumes I18nManager.isRTL, so they must stay in native RTL
  it.each([
    ["FlatList", <FlatList testID="l" horizontal data={[]} renderItem={() => null} />],
    ["SectionList", <SectionList testID="l" horizontal sections={[]} />],
    [
      "VirtualizedList",
      <VirtualizedList testID="l" horizontal getItem={() => null} getItemCount={() => 0} />,
    ],
  ])("horizontal %s stays native in RTL and is inverted in LTR", (_name, list) => {
    const { unmount } = renderInRTL(list);
    expect(screen.getByTestId("l").props.inverted).toBeFalsy();
    unmount();

    renderInDir("ltr", list);
    expect(screen.getByTestId("l").props.inverted).toBe(true);
    expect(styleOf("l").direction).toBe("rtl");
  });

  // The list is laid out RTL and mirrored back, so whatever the mirror already moves
  // to the left stays as it is. The header and its like are mirrored a second time.
  it("horizontal FlatList in LTR flips only what its mirror does not; items are LTR again", () => {
    renderInDir(
      "ltr",
      <View>
        <FlatList
          testID="l"
          horizontal
          data={[1]}
          style={{ marginLeft: 1, paddingLeft: 2 }}
          contentContainerStyle={{ paddingLeft: 4 }}
          ListHeaderComponent={<RNView testID="header" />}
          ListHeaderComponentStyle={{ marginLeft: 1, paddingLeft: 2 }}
          renderItem={() => <View testID="item" />}
        />
      </View>
    );
    const { contentContainerStyle } = screen.getByTestId("l").props;
    expect(styleOf("l")).toEqual({ ...mirror, direction: "rtl", marginRight: 1, paddingLeft: 2 });
    expect(StyleSheet.flatten(contentContainerStyle)).toEqual({ paddingLeft: 4 });
    const header = StyleSheet.flatten(screen.getByTestId("header").parent!.parent!.props.style);
    expect(header).toEqual({ ...mirror, marginLeft: 1, paddingRight: 2 });
    expect(styleOf("item")).toEqual({ direction: "ltr" });
  });

  it("a horizontal list keeps its mirror when it has a transform or a relative offset", () => {
    renderInDir(
      "ltr",
      <View>
        <FlatList testID="l" horizontal data={[]} renderItem={() => null} style={{ left: 3, transform: [{ translateX: 5 }] }} />
      </View>
    );
    expect(styleOf("l").transform).toEqual([{ translateX: 3 }, { translateX: 5 }, { scaleX: -1 }]);
  });

  it("leaves grid rows and short horizontal content to React Native", () => {
    renderInRTL(
      <>
        <FlatList testID="grid" numColumns={2} data={[1, 2]} renderItem={() => null} columnWrapperStyle={{ paddingLeft: 1 }} />
        <ScrollView testID="s" horizontal contentContainerStyle={{ alignItems: "flex-start" }} />
      </>
    );
    expect(screen.UNSAFE_getByType(RNFlatList).props.columnWrapperStyle).toEqual({ paddingLeft: 1 });
    expect(StyleSheet.flatten(screen.getByTestId("s").props.contentContainerStyle)).toEqual({ alignItems: "flex-start" });
  });

  it("vertical FlatList is laid out in its own direction", () => {
    renderInDir("ltr", <FlatList testID="l" data={[]} renderItem={() => null} />);
    expect(styleOf("l").direction).toBe("ltr");
    expect(screen.getByTestId("l").props.inverted).toBeFalsy();
  });
});

describe("animated components in native RTL", () => {
  const Box = createRTLAnimatedComponent(Animated.View);

  it("only flips transforms", () => {
    const x = new Animated.Value(5);
    renderInRTL(<Box testID="b" style={{ marginLeft: 1, transform: [{ translateX: x }] }} />);
    expect(styleOf("b")).toEqual({ marginLeft: 1, transform: [{ translateX: -5 }] });
    act(() => x.setValue(8));
  });

  it("sets direction in LTR", () => {
    renderInDir("ltr", <Box testID="b" style={{ left: 2, transform: [{ translateX: 5 }] }} />);
    expect(styleOf("b")).toEqual({
      direction: "ltr",
      transform: [{ translateX: 2 }, { translateX: 5 }],
    });
  });
});

describe("resolveStyle in native RTL", () => {
  it("sets the direction instead of flipping", () => {
    expect(resolveStyle({ marginLeft: 1 }, "rtl")).toEqual({ marginLeft: 1, direction: "rtl" });
    expect(resolveStyle({ marginLeft: 1 }, "ltr")).toEqual({ marginLeft: 1, direction: "ltr" });
  });

  it("flipStyle stays a plain flip", () => {
    expect(flipStyle({ marginLeft: 1 })).toEqual({ marginRight: 1 });
  });
});
