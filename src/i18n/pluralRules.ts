import { toBcp47 } from "../utils/toBcp47";

/** @internal */
export type PluralCategory = "zero" | "one" | "two" | "few" | "many" | "other";

/** @internal */
export interface PluralRules {
  /** The categories the language uses, always in the order zero, one, two, few, many, other */
  categories: readonly PluralCategory[];
  select(count: number): PluralCategory;
}

const ORDER: readonly PluralCategory[] = ["zero", "one", "two", "few", "many", "other"];

const cache = new Map<string, PluralRules>();

/**
 * Plural rules for `locale`: the engine's `Intl.PluralRules` when it has one,
 * otherwise the built-in CLDR rules below. Hermes has no `Intl.PluralRules`.
 * @internal
 */
export function getPluralRules(locale: string): PluralRules {
  let rules = cache.get(locale);
  if (!rules) {
    const tag = toBcp47(locale);
    rules = nativePluralRules(tag) ?? builtInPluralRules(tag);
    cache.set(locale, rules);
  }
  return rules;
}

function nativePluralRules(locale: string): PluralRules | null {
  if (typeof Intl === "undefined" || typeof Intl.PluralRules !== "function") return null;
  try {
    const native = new Intl.PluralRules(locale);
    const categories: unknown = native.resolvedOptions().pluralCategories;
    if (!Array.isArray(categories)) return null;
    return {
      categories: ORDER.filter((category) => categories.includes(category)),
      select: (count) => native.select(count),
    };
  } catch {
    return null;
  }
}

// The operands CLDR's rules are written in: the absolute value `n`, its integer
// part `i`, and the number of visible decimals `v` with their value `f`. Like
// `Intl.PluralRules`, at most three decimals count and trailing zeros don't.
interface Operands {
  n: number;
  i: number;
  v: number;
  f: number;
}

function operandsOf(count: number): Operands {
  const [whole, decimals = ""] = Math.abs(count).toFixed(3).split(".");
  const digits = decimals.replace(/0+$/, "");
  const i = Number(whole);
  if (!digits) return { n: i, i, v: 0, f: 0 };
  return { n: Number(`${whole}.${digits}`), i, v: digits.length, f: Number(digits) };
}

/** Whether `x` is a whole number from `from` to `to`. */
function within(x: number, from: number, to: number = from): boolean {
  return Number.isInteger(x) && x >= from && x <= to;
}

type Rule = [categories: string, select: (o: Operands) => PluralCategory];

const isMillions = ({ i, v }: Operands) => v === 0 && i !== 0 && i % 1_000_000 === 0;
const slavicOne = (x: number) => x % 10 === 1 && x % 100 !== 11;
const slavicFew = (x: number) => within(x % 10, 2, 4) && !within(x % 100, 12, 14);

/** What a language not listed below gets; also right for en, de, nl, sv, tr, el, … */
const DEFAULT_RULE: Rule = ["one other", ({ n }) => (n === 1 ? "one" : "other")];

// CLDR cardinal rules (release 48), by language. Left out, so they get the
// default: br, kw and sgs.
const RULES: ReadonlyArray<readonly [languages: string, rule: Rule]> = [
  [
    "bm bo dz hnj id ig ii ja jbo jv kde kea km ko lkt lo ms my nqo osa sah ses sg su th to tpi vi wo yo yue zh",
    ["other", () => "other"],
  ],
  ["ak bho csw guw ln mg nso pa ti wa", ["one other", ({ n }) => (within(n, 0, 1) ? "one" : "other")]],
  ["am as bn doi fa gu hi kn kok pcm zu", ["one other", ({ n, i }) => (i === 0 || n === 1 ? "one" : "other")]],
  ["ff hy kab", ["one other", ({ i }) => (i === 0 || i === 1 ? "one" : "other")]],
  [
    "fr pt",
    ["one many other", (o) => (o.i === 0 || o.i === 1 ? "one" : isMillions(o) ? "many" : "other")],
  ],
  [
    "ca es it lld pt-PT scn vec",
    ["one many other", (o) => (o.n === 1 ? "one" : isMillions(o) ? "many" : "other")],
  ],
  [
    "ar ars",
    [
      "zero one two few many other",
      ({ n }) => {
        if (n === 0) return "zero";
        if (n === 1) return "one";
        if (n === 2) return "two";
        if (within(n % 100, 3, 10)) return "few";
        if (within(n % 100, 11, 99)) return "many";
        return "other";
      },
    ],
  ],
  [
    "be ru uk",
    [
      "one few many other",
      ({ i, v }) => {
        if (v !== 0) return "other";
        if (slavicOne(i)) return "one";
        if (slavicFew(i)) return "few";
        return "many";
      },
    ],
  ],
  [
    "pl",
    [
      "one few many other",
      ({ i, v }) => {
        if (v !== 0) return "other";
        if (i === 1) return "one";
        if (slavicFew(i)) return "few";
        return "many";
      },
    ],
  ],
  [
    "bs hr sr",
    [
      "one few other",
      ({ i, v, f }) => {
        const x = v === 0 ? i : f;
        if (slavicOne(x)) return "one";
        if (slavicFew(x)) return "few";
        return "other";
      },
    ],
  ],
  [
    "cs sk",
    [
      "one few many other",
      ({ i, v }) => {
        if (v !== 0) return "many";
        if (i === 1) return "one";
        if (within(i, 2, 4)) return "few";
        return "other";
      },
    ],
  ],
  [
    "lt",
    [
      "one few many other",
      ({ n, f }) => {
        if (f !== 0) return "many";
        if (within(n % 100, 11, 19)) return "other";
        if (n % 10 === 1) return "one";
        if (within(n % 10, 2, 9)) return "few";
        return "other";
      },
    ],
  ],
  [
    "lv prg",
    [
      "zero one other",
      ({ n, v, f }) => {
        if ((v === 0 && (n % 10 === 0 || within(n % 100, 11, 19))) || (v === 2 && within(f % 100, 11, 19))) return "zero";
        if (v === 0 ? slavicOne(n) : v === 2 ? slavicOne(f) : f % 10 === 1) return "one";
        return "other";
      },
    ],
  ],
  [
    "ro",
    [
      "one few other",
      ({ n, v }) => {
        if (n === 1) return "one";
        if (v !== 0 || n === 0 || within(n % 100, 1, 19)) return "few";
        return "other";
      },
    ],
  ],
  [
    "sl",
    [
      "one two few other",
      ({ i, v }) => {
        if (v !== 0 || within(i % 100, 3, 4)) return "few";
        if (i % 100 === 1) return "one";
        if (i % 100 === 2) return "two";
        return "other";
      },
    ],
  ],
  [
    "dsb hsb",
    [
      "one two few other",
      ({ i, v, f }) => {
        const x = (v === 0 ? i : f) % 100;
        if (x === 1) return "one";
        if (x === 2) return "two";
        if (within(x, 3, 4)) return "few";
        return "other";
      },
    ],
  ],
  [
    "he",
    [
      "one two other",
      ({ i, v }) => {
        if ((i === 1 && v === 0) || (i === 0 && v !== 0)) return "one";
        if (i === 2 && v === 0) return "two";
        return "other";
      },
    ],
  ],
  [
    "iu naq sat se sma smi smj smn sms",
    ["one two other", ({ n }) => (n === 1 ? "one" : n === 2 ? "two" : "other")],
  ],
  [
    "is mk",
    ["one other", ({ i, v, f }) => (slavicOne(v === 0 ? i : f) ? "one" : "other")],
  ],
  [
    "ceb fil",
    [
      "one other",
      ({ i, v, f }) => (![4, 6, 9].includes((v === 0 ? i : f) % 10) ? "one" : "other"),
    ],
  ],
  [
    "da",
    ["one other", ({ n, i, f }) => (n === 1 || (f !== 0 && (i === 0 || i === 1)) ? "one" : "other")],
  ],
  [
    "si",
    ["one other", ({ n, i, f }) => (n === 0 || n === 1 || (i === 0 && f === 1) ? "one" : "other")],
  ],
  ["tzm", ["one other", ({ n }) => (within(n, 0, 1) || within(n, 11, 99) ? "one" : "other")]],
  [
    "shi",
    ["one few other", ({ n, i }) => (i === 0 || n === 1 ? "one" : within(n, 2, 10) ? "few" : "other")],
  ],
  ["blo ksh", ["zero one other", ({ n }) => (n === 0 ? "zero" : n === 1 ? "one" : "other")]],
  [
    "lag",
    ["zero one other", ({ n, i }) => (n === 0 ? "zero" : i === 0 || i === 1 ? "one" : "other")],
  ],
  [
    "cy",
    [
      "zero one two few many other",
      ({ n }) => {
        switch (n) {
          case 0:
            return "zero";
          case 1:
            return "one";
          case 2:
            return "two";
          case 3:
            return "few";
          case 6:
            return "many";
          default:
            return "other";
        }
      },
    ],
  ],
  [
    "ga",
    [
      "one two few many other",
      ({ n }) => {
        if (n === 1) return "one";
        if (n === 2) return "two";
        if (within(n, 3, 6)) return "few";
        if (within(n, 7, 10)) return "many";
        return "other";
      },
    ],
  ],
  [
    "gd",
    [
      "one two few other",
      ({ n }) => {
        if (n === 1 || n === 11) return "one";
        if (n === 2 || n === 12) return "two";
        if (within(n, 3, 10) || within(n, 13, 19)) return "few";
        return "other";
      },
    ],
  ],
  [
    "gv",
    [
      "one two few many other",
      ({ i, v }) => {
        if (v !== 0) return "many";
        if (i % 10 === 1) return "one";
        if (i % 10 === 2) return "two";
        if (i % 20 === 0) return "few";
        return "other";
      },
    ],
  ],
  [
    "mt",
    [
      "one two few many other",
      ({ n }) => {
        if (n === 1) return "one";
        if (n === 2) return "two";
        if (n === 0 || within(n % 100, 3, 10)) return "few";
        if (within(n % 100, 11, 19)) return "many";
        return "other";
      },
    ],
  ],
];

// Older codes that are still around (Java and Android report some of them).
const ALIASES: Record<string, string> = {
  in: "id",
  iw: "he",
  jw: "jv",
  mo: "ro",
  sh: "sr",
  tl: "fil",
};

function ruleKeyFor(locale: string): string {
  const [language, ...subtags] = locale.toLowerCase().split(/[-_]/);
  if (language === "pt") {
    // European Portuguese has rules of its own; every other region follows "pt".
    for (const subtag of subtags) {
      if (subtag.length === 1) break; // extensions, such as -u-nu-latn, start here
      if (subtag === "pt") return "pt-PT";
    }
  }
  return Object.prototype.hasOwnProperty.call(ALIASES, language) ? ALIASES[language] : language;
}

let ruleByLanguage: Map<string, Rule> | null = null;

/**
 * The rules used when the engine has no `Intl.PluralRules`. Exported for tests,
 * which compare them with Node's.
 * @internal
 */
export function builtInPluralRules(locale: string): PluralRules {
  if (!ruleByLanguage) {
    ruleByLanguage = new Map();
    for (const [languages, rule] of RULES) {
      for (const language of languages.split(" ")) ruleByLanguage.set(language, rule);
    }
  }
  const [categories, select] = ruleByLanguage.get(ruleKeyFor(locale)) ?? DEFAULT_RULE;
  return {
    categories: categories.split(" ") as PluralCategory[],
    select: (count) => (Number.isFinite(count) ? select(operandsOf(count)) : "other"),
  };
}
