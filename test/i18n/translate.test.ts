import { translate } from "../../src/i18n/translate";

const translations = {
  en: {
    greeting: "Hello {{name}}",
    home: { page: { title: "Home" } },
    items_one: "{{count}} item",
    items_other: "{{count}} items",
    onlyEn: "English only",
    "flat.dotted": "Flat dotted key",
  },
  ar: {
    greeting: "مرحبا {{name}}",
    home: { page: { title: "الرئيسية" } },
    items_zero: "لا عناصر",
    items_one: "عنصر واحد",
    items_two: "عنصران",
    items_few: "{{count}} عناصر",
    items_many: "{{count}} عنصرًا",
    items_other: "{{count}} عنصر",
  },
};

describe("translate", () => {
  let warn: jest.SpyInstance;
  beforeEach(() => {
    warn = jest.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => warn.mockRestore());

  it("interpolates params", () => {
    expect(translate("greeting", ["en"], translations, { name: "Ali" })).toBe("Hello Ali");
  });

  it("returns the template untouched without params", () => {
    expect(translate("greeting", ["en"], translations)).toBe("Hello {{name}}");
  });

  it("resolves nested keys with dot notation", () => {
    expect(translate("home.page.title", ["ar"], translations)).toBe("الرئيسية");
  });

  it("prefers a flat key containing dots over nested traversal", () => {
    expect(translate("flat.dotted", ["en"], translations)).toBe("Flat dotted key");
  });

  it("walks the fallback chain", () => {
    expect(translate("onlyEn", ["ar-EG", "ar", "en"], translations)).toBe("English only");
  });

  it("returns the key and warns in dev when missing everywhere", () => {
    expect(translate("nope.missing", ["ar", "en"], translations)).toBe("nope.missing");
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('"nope.missing"'));
  });

  it("does not resolve a key to a nested object", () => {
    expect(translate("home.page", ["en"], translations)).toBe("home.page");
  });

  describe("pluralization", () => {
    it.each([
      [1, "1 item"],
      [0, "0 items"],
      [5, "5 items"],
    ])("en count=%d -> %s", (count, expected) => {
      expect(translate("items", ["en"], translations, { count })).toBe(expected);
    });

    it.each([
      [0, "لا عناصر"],
      [1, "عنصر واحد"],
      [2, "عنصران"],
      [3, "3 عناصر"],
      [11, "11 عنصرًا"],
      [100, "100 عنصر"],
    ])("ar count=%d uses the Arabic plural category", (count, expected) => {
      expect(translate("items", ["ar"], translations, { count })).toBe(expected);
    });

    it("falls back to _other when the category key is missing", () => {
      const t = { en: { files_other: "{{count}} files" } };
      expect(translate("files", ["en"], t, { count: 1 })).toBe("1 files");
    });

    it("falls back to the base key when no plural keys exist", () => {
      const t = { en: { files: "{{count}} file(s)" } };
      expect(translate("files", ["en"], t, { count: 2 })).toBe("2 file(s)");
    });

    it("ignores a non-numeric count for plural selection", () => {
      const t = { en: { files: "{{count}} file(s)", files_other: "plural" } };
      expect(translate("files", ["en"], t, { count: "2" })).toBe("2 file(s)");
    });
  });
});
