import { toBcp47 } from "../utils/toBcp47";

/**
 * Formats a number according to the given locale.
 * Wraps Intl.NumberFormat (supported in Hermes).
 *
 * @example
 * formatNumber(1234.5, "en")    // "1,234.5"
 * formatNumber(1234.5, "ar-EG") // "١٬٢٣٤٫٥"
 */
export function formatNumber(
  value: number,
  locale: string,
  options?: Intl.NumberFormatOptions,
): string {
  try {
    return new Intl.NumberFormat(toBcp47(locale), options).format(value);
  } catch {
    return String(value);
  }
}

/**
 * Formats a date according to the given locale.
 * Wraps Intl.DateTimeFormat (supported in Hermes).
 *
 * @example
 * formatDate(new Date(), "en")    // "3/21/2026"
 * formatDate(new Date(), "ar-EG") // "٢١/٣/٢٠٢٦"
 */
export function formatDate(
  value: Date,
  locale: string,
  options?: Intl.DateTimeFormatOptions,
): string {
  try {
    return new Intl.DateTimeFormat(toBcp47(locale), options).format(value);
  } catch {
    return value.toLocaleDateString();
  }
}
