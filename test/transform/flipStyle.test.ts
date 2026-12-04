import { flipStyle } from "../../src/transform/flipStyle";
import {
  CROSS_AXIS_FLIP,
  PROPERTY_SWAP,
  VALUE_FLIP,
} from "../../src/transform/propertyMap";

describe("propertyMap tables", () => {
  it("PROPERTY_SWAP is symmetric (every swap has its inverse)", () => {
    for (const [from, to] of Object.entries(PROPERTY_SWAP)) {
      expect(PROPERTY_SWAP[to]).toBe(from);
    }
  });

  it("VALUE_FLIP and CROSS_AXIS_FLIP mappings are involutions", () => {
    for (const table of [VALUE_FLIP, CROSS_AXIS_FLIP]) {
      for (const mapping of Object.values(table)) {
        for (const [from, to] of Object.entries(mapping)) {
          expect(mapping[to]).toBe(from);
        }
      }
    }
  });
});

describe("flipStyle", () => {
  describe("physical property swaps", () => {
    it.each([
      ["marginLeft", "marginRight"],
      ["paddingLeft", "paddingRight"],
      ["borderLeftWidth", "borderRightWidth"],
      ["borderLeftColor", "borderRightColor"],
      ["borderTopLeftRadius", "borderTopRightRadius"],
      ["borderBottomLeftRadius", "borderBottomRightRadius"],
      ["left", "right"],
    ])("%s <-> %s", (a, b) => {
      expect(flipStyle({ [a]: 1 } as any)).toEqual({ [b]: 1 });
      expect(flipStyle({ [b]: 2 } as any)).toEqual({ [a]: 2 });
    });

    it("swaps both sides at once without one overwriting the other", () => {
      expect(flipStyle({ marginLeft: 4, marginRight: 16 })).toEqual({
        marginRight: 4,
        marginLeft: 16,
      });
    });
  });

  // I18nManager is always LTR in apps using expo-rtl, so RN would resolve
  // logical props as LTR. They MUST be swapped manually (NativeWind ms-*, pe-*,
  // start-* depend on this).
  describe("logical property swaps", () => {
    it.each([
      ["marginStart", "marginEnd"],
      ["paddingStart", "paddingEnd"],
      ["borderStartWidth", "borderEndWidth"],
      ["borderStartColor", "borderEndColor"],
      ["borderTopStartRadius", "borderTopEndRadius"],
      ["borderBottomStartRadius", "borderBottomEndRadius"],
      ["start", "end"],
    ])("%s <-> %s", (a, b) => {
      expect(flipStyle({ [a]: 8 } as any)).toEqual({ [b]: 8 });
      expect(flipStyle({ [b]: 9 } as any)).toEqual({ [a]: 9 });
    });
  });

  describe("value flips", () => {
    it.each([
      ["row", "row-reverse"],
      ["row-reverse", "row"],
    ] as const)("flexDirection %s -> %s", (from, to) => {
      expect(flipStyle({ flexDirection: from })).toEqual({ flexDirection: to });
    });

    it.each(["column", "column-reverse"] as const)(
      "leaves flexDirection %s alone",
      (fd) => {
        expect(flipStyle({ flexDirection: fd })).toEqual({ flexDirection: fd });
      }
    );

    it.each([
      ["left", "right"],
      ["right", "left"],
      ["start", "end"],
      ["end", "start"],
    ] as const)("textAlign %s -> %s", (from, to) => {
      expect(flipStyle({ textAlign: from } as any)).toEqual({ textAlign: to });
    });

    it.each(["center", "justify", "auto"] as const)(
      "leaves textAlign %s alone",
      (ta) => {
        expect(flipStyle({ textAlign: ta })).toEqual({ textAlign: ta });
      }
    );
  });

  describe("cross-axis alignment", () => {
    it.each([undefined, "column", "column-reverse"] as const)(
      "flips alignItems/alignSelf when flexDirection is %s",
      (fd) => {
        const input = {
          ...(fd ? { flexDirection: fd } : {}),
          alignItems: "flex-start" as const,
          alignSelf: "flex-end" as const,
        };
        expect(flipStyle(input)).toMatchObject({
          alignItems: "flex-end",
          alignSelf: "flex-start",
        });
      }
    );

    it.each(["row", "row-reverse"] as const)(
      "does NOT flip alignItems/alignSelf when flexDirection is %s (cross axis is vertical)",
      (fd) => {
        expect(
          flipStyle({
            flexDirection: fd,
            alignItems: "flex-start",
            alignSelf: "flex-end",
          })
        ).toMatchObject({ alignItems: "flex-start", alignSelf: "flex-end" });
      }
    );

    it("leaves center/stretch/baseline alone", () => {
      expect(
        flipStyle({ alignItems: "center", alignSelf: "stretch" })
      ).toEqual({ alignItems: "center", alignSelf: "stretch" });
    });

    it("never flips justifyContent (main axis is handled by flexDirection)", () => {
      expect(
        flipStyle({ flexDirection: "row", justifyContent: "flex-start" })
      ).toEqual({ flexDirection: "row-reverse", justifyContent: "flex-start" });
    });
  });

  describe("transforms", () => {
    it("negates numeric translateX and scaleX", () => {
      expect(
        flipStyle({ transform: [{ translateX: 10 }, { scaleX: 1 }] })
      ).toEqual({ transform: [{ translateX: -10 }, { scaleX: -1 }] });
    });

    it("leaves other transforms untouched", () => {
      const transform = [
        { translateY: 5 },
        { rotate: "45deg" },
        { scale: 2 },
      ] as const;
      expect(flipStyle({ transform: [...transform] } as any)).toEqual({
        transform: [...transform],
      });
    });

    it("leaves non-numeric translateX (e.g. Animated values) for the animated path", () => {
      const animated = { __animated: true };
      const out = flipStyle({ transform: [{ translateX: animated }] } as any);
      expect((out as any).transform[0].translateX).toBe(animated);
    });
  });

  it("passes through unrelated properties", () => {
    expect(
      flipStyle({ marginTop: 3, color: "red", width: 100, opacity: 0.5 } as any)
    ).toEqual({ marginTop: 3, color: "red", width: 100, opacity: 0.5 });
  });

  it("flipping twice restores the original style", () => {
    const style = {
      marginLeft: 1,
      paddingEnd: 2,
      flexDirection: "row" as const,
      textAlign: "left" as const,
      transform: [{ translateX: 7 }],
    };
    expect(flipStyle({ ...flipStyle(style) })).toEqual(style);
  });

  describe("purity and caching", () => {
    it("never mutates the input", () => {
      const transform = [{ translateX: 10 }];
      const input = { marginLeft: 4, flexDirection: "row" as const, transform };
      const snapshot = JSON.parse(JSON.stringify(input));
      flipStyle(input);
      expect(input).toEqual(snapshot);
      expect(input.transform).toBe(transform);
      expect(transform[0].translateX).toBe(10);
    });

    it("returns a new object", () => {
      const input = { marginTop: 1 };
      expect(flipStyle(input)).not.toBe(input);
    });

    it("returns the cached result for the same input reference", () => {
      const input = { marginLeft: 4 };
      expect(flipStyle(input)).toBe(flipStyle(input));
    });

    it("does not share results between equal but distinct objects", () => {
      expect(flipStyle({ marginLeft: 4 })).not.toBe(flipStyle({ marginLeft: 4 }));
    });
  });
});
