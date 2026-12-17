import { builtInPluralRules, getPluralRules } from "../../src/i18n/pluralRules";

// Compared with Node's ICU. Languages whose rules have been stable for years,
// so the test doesn't depend on which Node runs it.
const LANGUAGES =
  `af am ar az be bg bn bs ca cs cy da de el en es et eu fa fi fil fr ga gd gl gu
   he hi hr hu hy id is it ja ka kk km kn ko ky lo lt lv mk ml mn mr ms mt my nb ne
   nl pa pl pt pt-PT ro ru si sk sl sq sr sv sw ta te th tr uk ur uz vi zh zu`.split(/\s+/);

const counts = [
  ...Array.from({ length: 201 }, (_, n) => n),
  1000, 1001, 1002, 1011, 10_000, 100_000, 1_000_000, 1_000_001, 2_000_000,
  -1, -2, -5, -1.5,
  0.1, 0.01, 0.11, 0.21, 0.5, 1.1, 1.5, 2.01, 2.12, 2.3, 10.1, 11.2, 21.3,
  0.0004, 1.0001, 21.0004,
];

describe("the built-in plural rules", () => {
  it.each(LANGUAGES)("%s agrees with Intl.PluralRules", (language) => {
    const native = new Intl.PluralRules(language);
    const builtIn = builtInPluralRules(language);
    const wrong = counts
      .filter((count) => builtIn.select(count) !== native.select(count))
      .map((count) => `${count}: ${builtIn.select(count)}, expected ${native.select(count)}`);
    expect(wrong).toEqual([]);
    expect([...builtIn.categories].sort()).toEqual([...native.resolvedOptions().pluralCategories].sort());
  });

  it.each([
    ["ar-EG", 5, "few"],
    ["ar_EG", 5, "few"],
    ["AR", 5, "few"],
    ["iw", 2, "two"],
    ["in", 1, "other"],
    ["tl", 4, "other"],
    ["mo", 0, "few"],
    ["sh", 3, "few"],
    ["sr-Latn-RS", 3, "few"],
    ["zh-Hant-TW", 1, "other"],
    ["pt-BR", 0, "one"],
    ["pt-AO", 0, "one"],
    ["pt-PT", 0, "other"],
    ["pt-Latn-PT", 0, "other"],
    ["pt-u-nu-latn", 0, "one"],
  ])("%s: %d is %s", (locale, count, category) => {
    expect(builtInPluralRules(locale).select(count)).toBe(category);
  });

  it.each(["qaa", "constructor", ""])("an unknown language (%p) has one and other", (locale) => {
    const rules = builtInPluralRules(locale);
    expect(rules.categories).toEqual(["one", "other"]);
    expect([0, 1, 2].map((n) => rules.select(n))).toEqual(["other", "one", "other"]);
  });

  it.each([NaN, Infinity, -Infinity])("%p is other", (count) => {
    expect(builtInPluralRules("fil").select(count)).toBe("other");
  });
});

describe("getPluralRules", () => {
  it("lists the categories in the order zero, one, two, few, many, other", () => {
    expect(getPluralRules("ar").categories).toEqual(["zero", "one", "two", "few", "many", "other"]);
    expect(getPluralRules("ru").categories).toEqual(["one", "few", "many", "other"]);
  });

  it("uses Intl.PluralRules when the engine has it", () => {
    const select = jest.spyOn(Intl.PluralRules.prototype, "select");
    getPluralRules("de").select(3);
    expect(select).toHaveBeenCalledWith(3);
  });
});
