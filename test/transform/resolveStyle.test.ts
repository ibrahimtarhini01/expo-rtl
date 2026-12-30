import { StyleSheet } from "react-native";
import { resolveStyle } from "../../src";

describe("resolveStyle", () => {
  it("returns undefined for null/undefined", () => {
    expect(resolveStyle(undefined, "rtl")).toBeUndefined();
    expect(resolveStyle(null as any, "ltr")).toBeUndefined();
  });

  // `style={condition && styles.x}`
  it.each([false, null, ""])("returns undefined for %j in both directions", (style) => {
    expect(resolveStyle(style as any, "ltr")).toBeUndefined();
    expect(resolveStyle(style as any, "rtl")).toBeUndefined();
  });

  // react-native-web flattens "no style" to {}, which its FlatList rejects
  it("returns undefined for no style on web", () => {
    const flatten = jest.spyOn(StyleSheet, "flatten").mockImplementation((() => ({})) as any);
    try {
      expect(resolveStyle(undefined, "ltr")).toBeUndefined();
      expect(resolveStyle(undefined, "rtl")).toBeUndefined();
    } finally {
      flatten.mockRestore();
    }
  });

  it("keeps a function style a function and flips what it returns", () => {
    const style = ({ pressed }: { pressed: boolean }) => [
      { paddingLeft: 10 },
      pressed && { marginStart: 1 },
    ];
    const resolved = resolveStyle(style as any, "rtl") as unknown as typeof style;
    expect(resolved({ pressed: true })).toEqual({ paddingRight: 10, marginEnd: 1 });
    expect(resolved({ pressed: false })).toEqual({ paddingRight: 10 });
  });

  it("flattens but does not flip in LTR", () => {
    expect(resolveStyle([{ marginLeft: 1 }, { paddingStart: 2 }], "ltr")).toEqual({
      marginLeft: 1,
      paddingStart: 2,
    });
  });

  it("flattens then flips in RTL", () => {
    expect(
      resolveStyle([{ marginLeft: 1 }, false, { flexDirection: "row" }], "rtl")
    ).toEqual({ marginRight: 1, flexDirection: "row-reverse" });
  });

  it("works with StyleSheet.create styles", () => {
    const styles = StyleSheet.create({ box: { left: 10, paddingEnd: 4 } });
    expect(resolveStyle(styles.box, "rtl")).toEqual({ right: 10, paddingStart: 4 });
  });

  it("lets later styles win before flipping", () => {
    expect(
      resolveStyle([{ marginLeft: 1 }, { marginLeft: 5 }], "rtl")
    ).toEqual({ marginRight: 5 });
  });
});
