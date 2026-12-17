import { languageName } from "../../src/expo-ai/languageName";

const NativeDisplayNames = Intl.DisplayNames;
const setDisplayNames = (value: unknown) =>
  Object.defineProperty(Intl, "DisplayNames", { value, configurable: true, writable: true });

afterEach(() => {
  setDisplayNames(NativeDisplayNames);
});

describe("languageName", () => {
  it("uses Intl.DisplayNames when the engine has it", () => {
    expect(languageName("fr-CA")).toBe("Canadian French");
  });

  describe("without Intl.DisplayNames, as on Hermes", () => {
    beforeEach(() => {
      setDisplayNames(undefined);
    });

    it.each([
      ["en", "English"],
      ["fr", "French"],
      ["fr-CA", "French"],
      ["de_AT", "German"],
      ["JA", "Japanese"],
      ["ar-EG", "Arabic"],
      ["iw", "Hebrew"],
      ["in", "Indonesian"],
      ["tl", "Filipino"],
      ["zh", "Chinese"],
      ["zh-CN", "Simplified Chinese"],
      ["zh-Hans-HK", "Simplified Chinese"],
      ["zh-TW", "Traditional Chinese"],
      ["zh-Hant", "Traditional Chinese"],
      ["pt", "Portuguese"],
      ["pt-BR", "Brazilian Portuguese"],
      ["pt-PT", "European Portuguese"],
      ["pt-u-nu-latn", "Portuguese"],
      ["sr", "Serbian"],
      ["sr-Latn-RS", "Serbian (Latin script)"],
    ])("%s is %s", (locale, name) => {
      expect(languageName(locale)).toBe(name);
    });

    it.each(["qaa", "constructor"])("returns %s itself, which it has no name for", (locale) => {
      expect(languageName(locale)).toBe(locale);
    });
  });

  it("uses the built-in names when Intl.DisplayNames throws", () => {
    setDisplayNames(
      class {
        constructor() {
          throw new RangeError("unsupported");
        }
      }
    );
    expect(languageName("fr")).toBe("French");
  });

  it.each([
    ["echoes the tag", (tag: string) => tag],
    ["echoes the tag in another case", (tag: string) => tag.toUpperCase()],
    ["has no answer", () => undefined],
  ])("uses the built-in names when Intl.DisplayNames %s", (_, of) => {
    setDisplayNames(
      class {
        of = of;
      }
    );
    expect(languageName("fr")).toBe("French");
  });
});
