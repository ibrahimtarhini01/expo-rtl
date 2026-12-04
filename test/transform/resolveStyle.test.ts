import { StyleSheet } from "react-native";
import { resolveStyle } from "../../src/transform/resolveStyle";

describe("resolveStyle", () => {
  it("returns undefined for null/undefined", () => {
    expect(resolveStyle(undefined, "rtl")).toBeUndefined();
    expect(resolveStyle(null as any, "ltr")).toBeUndefined();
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
