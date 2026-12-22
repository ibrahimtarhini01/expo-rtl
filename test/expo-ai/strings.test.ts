import {
  buildEntries,
  buildMap,
  chunkEntries,
  hashTranslations,
  isMostlyCopied,
  isValidTranslation,
  type Entry,
} from "../../src/expo-ai/strings";

const keysOf = (entries: Entry[]) => entries.map((e) => e.path.join("."));
const entryAt = (entries: Entry[], key: string) => {
  const entry = entries.find((e) => e.path.join(".") === key);
  if (!entry) throw new Error(`no entry for ${key}`);
  return entry;
};

const plurals = {
  cart: {
    items_one: "1 item",
    items_other: "{{count}} items in {{shop}}",
  },
};

describe("buildEntries", () => {
  it("flattens nested maps and keeps dotted keys whole", () => {
    const entries = buildEntries({ home: { title: "Home" }, "home.cta": "Start" }, "fr");
    expect(entries.map((e) => e.path)).toEqual([["home", "title"], ["home.cta"]]);
  });

  it.each([
    ["ar", ["zero", "two", "few", "many"]],
    ["ru", ["few", "many"]],
    ["fr", ["many"]],
    ["de", []],
    ["ja", []],
  ])("%s gains the plural categories %p", (locale, added) => {
    expect(keysOf(buildEntries(plurals, locale))).toEqual([
      "cart.items_one",
      "cart.items_other",
      ...added.map((category) => `cart.items_${category}`),
    ]);
  });

  it("uses the _other text as the source of an added category", () => {
    const few = entryAt(buildEntries(plurals, "ru"), "cart.items_few");
    expect(few.text).toBe("{{count}} items in {{shop}}");
    expect(few.description).toBe(
      'Plural form "few": the wording used when the number is 2, 3, 4, 22.'
    );
  });

  it.each(["fr", "pt", "ru"])("%s translates _one from _other, because it isn't only used for 1", (locale) => {
    const one = entryAt(buildEntries(plurals, locale), "cart.items_one");
    expect(one.text).toBe("{{count}} items in {{shop}}");
    expect(isValidTranslation("1 article dans {{shop}}", one)).toBe(false);
    expect(isValidTranslation("{{count}} article dans {{shop}}", one)).toBe(true);
  });

  it.each(["de", "ar"])("%s keeps the _one text, because it is only used for 1", (locale) => {
    expect(entryAt(buildEntries(plurals, locale), "cart.items_one").text).toBe("1 item");
  });

  it("is not a plural family without both _one and _other", () => {
    const entries = buildEntries({ size_other: "Other size" }, "ar");
    expect(keysOf(entries)).toEqual(["size_other"]);
    expect(entries[0].description).toBeUndefined();
  });

  it("adds the same categories on an engine without Intl.PluralRules", () => {
    const native = Intl.PluralRules;
    const setPluralRules = (value: unknown) =>
      Object.defineProperty(Intl, "PluralRules", { value, configurable: true, writable: true });
    setPluralRules(undefined);
    try {
      // A fresh registry: the rules are cached per locale
      jest.isolateModules(() => {
        const strings: typeof import("../../src/expo-ai/strings") = require("../../src/expo-ai/strings");
        const entries = strings.buildEntries(plurals, "ar");
        expect(keysOf(entries)).toEqual([
          "cart.items_one",
          "cart.items_other",
          "cart.items_zero",
          "cart.items_two",
          "cart.items_few",
          "cart.items_many",
        ]);
        expect(entryAt(entries, "cart.items_few").description).toBe(
          'Plural form "few": the wording used when the number is 3, 4, 5, 6.'
        );
      });
    } finally {
      setPluralRules(native);
    }
  });
});

describe("isValidTranslation", () => {
  const [plain] = buildEntries({ hi: "Hi {{name}}" }, "fr");

  it.each([
    ["Salut {{name}}", true],
    ["{{name}}, salut {{name}}", true],
    ["Salut", false],
    ["Salut {{nom}}", false],
    ["Salut {{ name }}", false],
    ["Salut {{name}} {{extra}}", false],
    ["   ", false],
    [undefined, false],
    [42, false],
  ])("%p → %p", (value, valid) => {
    expect(isValidTranslation(value, plain)).toBe(valid);
  });

  const arabic = buildEntries(plurals, "ar");

  it.each(["zero", "one", "two"])("%s may leave out {{count}}", (category) => {
    expect(isValidTranslation("عنصران في {{shop}}", entryAt(arabic, `cart.items_${category}`))).toBe(true);
  });

  it.each(["few", "many", "other"])("%s must keep {{count}}", (category) => {
    const entry = entryAt(arabic, `cart.items_${category}`);
    expect(isValidTranslation("عناصر في {{shop}}", entry)).toBe(false);
    expect(isValidTranslation("{{count}} عناصر في {{shop}}", entry)).toBe(true);
  });

  it("only {{count}} is optional", () => {
    expect(isValidTranslation("لا عناصر", entryAt(arabic, "cart.items_zero"))).toBe(false);
  });

  it("a form may use a placeholder its _other sibling has", () => {
    const one = entryAt(arabic, "cart.items_one");
    expect(isValidTranslation("عنصر واحد", one)).toBe(true);
    expect(isValidTranslation("{{count}} عنصر", one)).toBe(true);
    expect(isValidTranslation("{{price}} عنصر", one)).toBe(false);
  });
});

describe("buildMap", () => {
  it("nests translated strings, leaves out missing ones and copies blank ones", () => {
    const entries = buildEntries({ a: { b: "One", c: "Two" }, sep: " ", d: "Three" }, "fr");
    const strings = { '["a","b"]': "Un", '["d"]': "Trois" };
    expect(buildMap(entries, strings)).toEqual({ a: { b: "Un" }, sep: " ", d: "Trois" });
  });
});

describe("chunkEntries", () => {
  const entries = buildEntries({ a: "12345", b: "12345", c: "12345", d: "12345", e: "12345" }, "fr");

  it("splits on the number of strings", () => {
    expect(chunkEntries(entries, 2, 1000).map((c) => c.length)).toEqual([2, 2, 1]);
  });

  it("splits on the number of characters", () => {
    expect(chunkEntries(entries, 30, 15).map((c) => c.length)).toEqual([3, 2]);
  });

  it("gives a string over the budget a chunk of its own", () => {
    expect(chunkEntries(entries, 30, 3).map((c) => c.length)).toEqual([1, 1, 1, 1, 1]);
  });

  it("returns no chunks for no entries", () => {
    expect(chunkEntries([], 30, 1000)).toEqual([]);
  });
});

describe("isValidTranslation with the model's JSON in the string", () => {
  const [entry] = buildEntries({ a: "Thanks {{name}}!" }, "ja");

  it.each([
    "{{name}}さん、ありがとう！」} 会社名: 食料品配達アプリ",
    "{{name}}さん、ありがとう！} } }",
    '"{{name}}さん、ありがとう！"',
  ])("rejects %s", (value) => {
    expect(isValidTranslation(value, entry)).toBe(false);
  });

  it("allows quotes inside the text, and what the source has itself", () => {
    expect(isValidTranslation('「ありがとう」 "{{name}}" さん', entry)).toBe(true);
    const [braces] = buildEntries({ a: 'Type "{code}"' }, "fr");
    expect(isValidTranslation('Tapez "{code}"', braces)).toBe(true);
    const [quoted] = buildEntries({ a: '"Best app ever"' }, "fr");
    expect(isValidTranslation('"La meilleure appli"', quoted)).toBe(true);
  });
});

describe("isMostlyCopied", () => {
  const entries = buildEntries(
    { title: "Fresh Basket", total: "Total: {{amount}}", empty: "Your cart is empty", out: "Log out" },
    "fr"
  );

  it("is true when most phrases came back unchanged", () => {
    expect(isMostlyCopied(entries, ["Fresh Basket", "Total : {{amount}}", "Your cart is empty", "Déconnexion"])).toBe(true);
  });

  it("allows a name that stays the same", () => {
    expect(isMostlyCopied(entries, ["Fresh Basket", "Total: {{amount}}", "Votre panier est vide", "Déconnexion"])).toBe(false);
  });

  it("ignores single words, which can be the same in both languages", () => {
    const words = buildEntries({ menu: "Menu", total: "Total: {{amount}}" }, "fr");
    expect(isMostlyCopied(words, ["Menu", "Total: {{amount}}"])).toBe(false);
  });
});

describe("hashTranslations", () => {
  it("is stable for equal content and changes with it", () => {
    expect(hashTranslations({ a: "x" })).toBe(hashTranslations({ a: "x" }));
    expect(hashTranslations({ a: "x" })).not.toBe(hashTranslations({ a: "y" }));
    expect(hashTranslations({ a: "x" })).not.toBe(hashTranslations({ b: "x" }));
  });
});
