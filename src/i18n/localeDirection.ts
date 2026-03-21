import type { Direction } from "../types";

/**
 * Languages written right-to-left (BCP 47 language subtags).
 * This is the well-known, stable set of RTL scripts/languages.
 */
const RTL_LANGUAGES = new Set([
  "ar",   // Arabic
  "arc",  // Aramaic
  "dv",   // Divehi
  "fa",   // Persian
  "ha",   // Hausa (when written in Arabic script)
  "he",   // Hebrew
  "khw",  // Khowar
  "ks",   // Kashmiri
  "ku",   // Kurdish
  "ps",   // Pashto
  "ur",   // Urdu
  "yi",   // Yiddish
]);

/**
 * Resolves a BCP 47 locale tag to a layout direction.
 *
 * @example
 * directionForLocale("ar")     // "rtl"
 * directionForLocale("ar-EG")  // "rtl"
 * directionForLocale("en")     // "ltr"
 * directionForLocale("en-US")  // "ltr"
 */
export function directionForLocale(locale: string): Direction {
  const lang = locale.split("-")[0].toLowerCase();
  return RTL_LANGUAGES.has(lang) ? "rtl" : "ltr";
}
