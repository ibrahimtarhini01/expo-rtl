import { translate } from "../../src";

// Hermes has no Intl.PluralRules. In a file of its own: the rules are cached per locale.
const NativePluralRules = Intl.PluralRules;
const setPluralRules = (value: unknown) =>
  Object.defineProperty(Intl, "PluralRules", { value, configurable: true, writable: true });

beforeEach(() => {
  setPluralRules(undefined);
});

afterEach(() => {
  setPluralRules(NativePluralRules);
});

const forms = (...categories: string[]) =>
  Object.fromEntries(categories.map((category) => [`items_${category}`, `${category}: {{count}}`]));

const translations = {
  en: forms("one", "other"),
  ar: forms("zero", "one", "two", "few", "many", "other"),
  ru: forms("one", "few", "many", "other"),
  fr: forms("one", "many", "other"),
  "pt-PT": forms("one", "many", "other"),
  ja: forms("one", "other"),
  qaa: forms("one", "other"),
};

describe("translate, without Intl.PluralRules", () => {
  it.each([
    ["en", 0, "other"],
    ["en", 1, "one"],
    ["en", 2, "other"],
    ["ar", 0, "zero"],
    ["ar", 1, "one"],
    ["ar", 2, "two"],
    ["ar", 5, "few"],
    ["ar", 11, "many"],
    ["ar", 100, "other"],
    ["ar", 103, "few"],
    ["ru", 1, "one"],
    ["ru", 3, "few"],
    ["ru", 5, "many"],
    ["ru", 11, "many"],
    ["ru", 21, "one"],
    ["ru", 1.5, "other"],
    ["fr", 0, "one"],
    ["fr", 1.5, "one"],
    ["fr", 2, "other"],
    ["fr", 1_000_000, "many"],
    ["pt-PT", 0, "other"],
    ["pt-PT", 1, "one"],
    ["ja", 1, "other"],
    ["ja", 5, "other"],
    // A language the built-in rules don't know
    ["qaa", 1, "one"],
    ["qaa", 2, "other"],
  ])("%s count=%p uses _%s", (locale, count, category) => {
    expect(translate("items", [locale], translations, { count })).toBe(`${category}: ${count}`);
  });

  it("uses the rules of the locale the text is found in", () => {
    expect(translate("items", ["ar-EG", "ar", "en"], translations, { count: 5 })).toBe("few: 5");
    expect(translate("items", ["de", "en"], translations, { count: 1 })).toBe("one: 1");
  });

  it("also uses the built-in rules when Intl.PluralRules can't list its categories", () => {
    setPluralRules(
      class {
        resolvedOptions() {
          return {};
        }
        select() {
          return "other";
        }
      }
    );
    const uk = { uk: forms("one", "few", "many", "other") };
    expect(translate("items", ["uk"], uk, { count: 3 })).toBe("few: 3");
  });
});
