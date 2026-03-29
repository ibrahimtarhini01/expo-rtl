import { interpolate } from "./interpolate";
import type { TranslationMap, TranslationValue, Translations } from "./types";

/**
 * Resolves a translation key using a fallback chain, with interpolation and pluralization.
 * Supports nested keys via dot notation: `t("home.page.title")`.
 *
 * **Pluralization** (react-i18next style):
 * If `params.count` is provided, appends the plural category as a suffix:
 *   `key_one`, `key_other`, `key_few`, etc.
 * Falls back to the base key if no suffixed key is found.
 *
 * **Fallback chain**: tries each locale in order (e.g. ar-EG → ar → en)
 *
 * @example
 * translate("greeting", ["en"], translations, { name: "Ali" })
 * translate("home.page.items", ["ar-EG", "ar", "en"], translations, { count: 3 })
 */
export function translate(
  key: string,
  fallbackChain: string[],
  translations: Translations,
  params?: Record<string, string | number>
): string {
  const count = params?.count;
  const hasPluralCount = count != null && typeof count === "number";

  const resolved = resolveKey(key, fallbackChain, translations, hasPluralCount ? count : undefined);

  if (resolved == null) {
    if (__DEV__) {
      console.warn(`[expo-rtl] Missing translation key "${key}" for locale "${fallbackChain[0] ?? "?"}"`);
    }
    return key;
  }
  if (!params) return resolved;

  return interpolate(resolved, params);
}

function resolveKey(
  key: string,
  fallbackChain: string[],
  translations: Translations,
  count: number | undefined
): string | undefined {
  for (const loc of fallbackChain) {
    const map = translations[loc];
    if (!map) continue;

    // If count is provided, try plural-suffixed key first
    if (count != null) {
      const category = getPluralCategory(loc, count);
      const suffixed = getNestedValue(map, `${key}_${category}`);
      if (typeof suffixed === "string") return suffixed;

      const other = getNestedValue(map, `${key}_other`);
      if (typeof other === "string") return other;
    }

    // Try base key
    const value = getNestedValue(map, key);
    if (typeof value === "string") return value;
  }

  return undefined;
}

/**
 * Resolves a dot-notation key against a nested translation map.
 * "home.page.title" → map.home.page.title
 */
const keyPartsCache = new Map<string, string[]>();

function getNestedValue(map: TranslationMap, key: string): TranslationValue | undefined {
  // Fast path: direct key lookup (flat translations or key without dots)
  if (key in map) return map[key];

  // Dot-notation traversal — cache split results since keys are a finite static set
  let parts = keyPartsCache.get(key);
  if (!parts) {
    parts = key.split(".");
    keyPartsCache.set(key, parts);
  }
  let current: TranslationValue = map;

  for (const part of parts) {
    if (current == null || typeof current === "string") return undefined;
    current = (current as TranslationMap)[part];
  }

  return current;
}

const pluralRulesCache = new Map<string, Intl.PluralRules>();

function getPluralCategory(locale: string, count: number): string {
  try {
    let rules = pluralRulesCache.get(locale);
    if (!rules) {
      rules = new Intl.PluralRules(locale);
      pluralRulesCache.set(locale, rules);
    }
    return rules.select(count);
  } catch {
    return count === 1 ? "one" : "other";
  }
}
