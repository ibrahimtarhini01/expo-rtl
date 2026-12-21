import {
  buildFallbackChain,
  directionForLocale,
  formatDate,
  formatNumber,
} from "../../src";
import { interpolate } from "../../src/i18n/interpolate";
import { getEffectiveInverted } from "../../src/utils/getEffectiveInverted";

describe("buildFallbackChain", () => {
  it.each<[string, string | string[] | undefined, string[]]>([
    ["ar-EG", "en", ["ar-EG", "ar", "en"]],
    ["zh-Hant-TW", ["en"], ["zh-Hant-TW", "zh-Hant", "zh", "en"]],
    ["ar_EG", "en", ["ar_EG", "ar", "en"]],
    ["en", undefined, ["en"]],
    ["en", ["fr", "de"], ["en", "fr", "de"]],
  ])("%s + %j -> %j", (locale, fb, expected) => {
    expect(buildFallbackChain(locale, fb)).toEqual(expected);
  });

  it("de-duplicates fallbacks already in the chain", () => {
    expect(buildFallbackChain("ar-EG", ["ar", "en", "en"])).toEqual([
      "ar-EG",
      "ar",
      "en",
    ]);
  });
});

describe("interpolate", () => {
  it("replaces placeholders", () => {
    expect(interpolate("Hello {{name}}, {{count}} new", { name: "Ali", count: 3 })).toBe(
      "Hello Ali, 3 new"
    );
  });

  it("replaces repeated placeholders", () => {
    expect(interpolate("{{a}}-{{a}}", { a: "x" })).toBe("x-x");
  });

  it("keeps unknown placeholders as-is", () => {
    expect(interpolate("Hi {{missing}}", {})).toBe("Hi {{missing}}");
  });

  it("renders 0 rather than treating it as missing", () => {
    expect(interpolate("{{n}} items", { n: 0 })).toBe("0 items");
  });
});

describe("directionForLocale", () => {
  it.each([
    "ar", "ar-EG", "he", "fa-IR", "ur", "ps", "yi", "ku", "dv", "AR-sa",
    "ar_EG", "iw", "ckb", "ckb-IQ", "sd", "ug", "pnb", "syr",
    "pa-Arab-PK", "az-Arab", "uz_Arab_AF", "ha-Arab",
  ])(
    "%s is rtl",
    (locale) => {
      expect(directionForLocale(locale)).toBe("rtl");
    }
  );

  it.each([
    "en", "en-US", "fr", "zh-Hant-TW", "tr", "arn",
    "ha", "ha-NG", "ur-Latn", "ks-Deva", "ku-Latn-TR", "pa-Guru", "de-1996",
  ])("%s is ltr", (locale) => {
    expect(directionForLocale(locale)).toBe("ltr");
  });
});

describe("formatting", () => {
  it("formats numbers per locale", () => {
    expect(formatNumber(1234.5, "en")).toBe("1,234.5");
  });

  it("passes options through", () => {
    expect(formatNumber(0.25, "en", { style: "percent" })).toBe("25%");
  });

  it("falls back to String() on an invalid locale", () => {
    expect(formatNumber(42, "not a locale!!")).toBe("42");
  });

  it("formats dates per locale", () => {
    const d = new Date(Date.UTC(2026, 2, 21, 12));
    expect(formatDate(d, "en", { timeZone: "UTC" })).toBe("3/21/2026");
  });

  it("does not throw on an invalid locale", () => {
    expect(typeof formatDate(new Date(), "not a locale!!")).toBe("string");
  });
});

describe("getEffectiveInverted", () => {
  it("returns inverted unchanged when not RTL-horizontal", () => {
    expect(getEffectiveInverted(true, false)).toBe(true);
    expect(getEffectiveInverted(false, false)).toBe(false);
    expect(getEffectiveInverted(undefined, false)).toBeUndefined();
    expect(getEffectiveInverted(null, false)).toBeNull();
  });

  it("toggles inverted for RTL horizontal lists", () => {
    expect(getEffectiveInverted(undefined, true)).toBe(true);
    expect(getEffectiveInverted(null, true)).toBe(true);
    expect(getEffectiveInverted(false, true)).toBe(true);
    expect(getEffectiveInverted(true, true)).toBe(false);
  });
});
