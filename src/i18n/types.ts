/** A nested or flat translation value */
export type TranslationValue = string | { [key: string]: TranslationValue };

/** A single locale's translations — supports nested objects and dot-notation access */
export type TranslationMap = { [key: string]: TranslationValue };

/**
 * All translations keyed by locale. Supports nested keys accessed via dot notation.
 *
 * Pluralization uses key suffixes (react-i18next style):
 *   `key_zero`, `key_one`, `key_two`, `key_few`, `key_many`, `key_other`
 *
 * @example
 * {
 *   en: {
 *     greeting: "Hello {{name}}",
 *     home: {
 *       page: {
 *         title: "Welcome",
 *         items_one: "{{count}} item",
 *         items_other: "{{count}} items",
 *       },
 *     },
 *   },
 *   ar: {
 *     greeting: "مرحبا {{name}}",
 *     home: {
 *       page: {
 *         title: "أهلاً",
 *         items_one: "عنصر {{count}}",
 *         items_other: "{{count}} عناصر",
 *       },
 *     },
 *   },
 * }
 *
 * // Access via dot notation:
 * t("home.page.title")                  // "Welcome"
 * t("home.page.items", { count: 3 })    // "3 items"
 */
export type Translations = Record<string, TranslationMap>;

/** Extracts all dot-notation key paths from a translation map */
export type DotPaths<T, Prefix extends string = ""> = T extends string
  ? Prefix
  : {
      [K in keyof T & string]: DotPaths<
        T[K],
        Prefix extends "" ? K : `${Prefix}.${K}`
      >;
    }[keyof T & string];

/** Extracts valid translation keys from a Translations object for use with useRTL<TKeys>() */
export type TranslationKeys<T extends Translations> = DotPaths<T[keyof T]>;
