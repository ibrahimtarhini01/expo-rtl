import type { Direction } from "../types";

/**
 * Languages written right-to-left by default (BCP 47 language subtags, plus the
 * old `iw` for Hebrew). For a language written in several scripts, a script
 * subtag in the locale decides instead (see RTL_SCRIPTS).
 */
const RTL_LANGUAGES = new Set([
  "ar",   // Arabic
  "arc",  // Aramaic
  "ars",  // Najdi Arabic
  "arz",  // Egyptian Arabic
  "azb",  // South Azerbaijani
  "bal",  // Baluchi
  "ckb",  // Central Kurdish (Sorani)
  "dv",   // Divehi
  "fa",   // Persian
  "he",   // Hebrew
  "iw",   // Hebrew (old code)
  "khw",  // Khowar
  "ks",   // Kashmiri
  "ku",   // Kurdish (kept RTL: apps use it for Sorani; `ku-Latn` is LTR)
  "lrc",  // Northern Luri
  "mzn",  // Mazanderani
  "nqo",  // N'Ko
  "pnb",  // Western Punjabi
  "prs",  // Dari
  "ps",   // Pashto
  "sd",   // Sindhi
  "sdh",  // Southern Kurdish
  "skr",  // Saraiki
  "syr",  // Syriac
  "ug",   // Uyghur
  "ur",   // Urdu
  "yi",   // Yiddish
]);

/** Right-to-left scripts (ISO 15924), for locales that name one, like `pa-Arab`. */
const RTL_SCRIPTS = new Set(["adlm", "arab", "aran", "hebr", "nkoo", "rohg", "syrc", "thaa"]);

/**
 * Resolves a locale tag to a layout direction. Accepts `-` and `_` separators.
 *
 * @example
 * directionForLocale("ar")      // "rtl"
 * directionForLocale("ar-EG")   // "rtl"
 * directionForLocale("en-US")   // "ltr"
 * directionForLocale("pa-Arab") // "rtl"
 * directionForLocale("ur-Latn") // "ltr"
 */
export function directionForLocale(locale: string): Direction {
  const [language, ...subtags] = locale.toLowerCase().split(/[-_]/);
  // The script is the only four-letter subtag (variants that short start with a digit).
  const script = subtags.find((subtag) => /^[a-z]{4}$/.test(subtag));
  const isRTL = script ? RTL_SCRIPTS.has(script) : RTL_LANGUAGES.has(language);
  return isRTL ? "rtl" : "ltr";
}
