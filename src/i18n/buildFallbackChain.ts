/**
 * Builds a locale fallback chain by progressively stripping subtags,
 * then appending any explicit fallback locales.
 *
 * @example
 * buildFallbackChain("ar-EG", "en")           → ["ar-EG", "ar", "en"]
 * buildFallbackChain("zh-Hant-TW", ["en"])    → ["zh-Hant-TW", "zh-Hant", "zh", "en"]
 * buildFallbackChain("en", undefined)          → ["en"]
 * buildFallbackChain("en", ["fr", "de"])       → ["en", "fr", "de"]
 */
export function buildFallbackChain(
  locale: string,
  fallbackLocale?: string | string[]
): string[] {
  const chain: string[] = [];
  const seen = new Set<string>();

  // Add progressive parents: ar-EG → ar
  const parts = locale.split("-");
  for (let i = parts.length; i >= 1; i--) {
    const tag = parts.slice(0, i).join("-");
    if (!seen.has(tag)) {
      chain.push(tag);
      seen.add(tag);
    }
  }

  // Append explicit fallbacks
  const fallbacks =
    fallbackLocale == null
      ? []
      : typeof fallbackLocale === "string"
        ? [fallbackLocale]
        : fallbackLocale;

  for (const fb of fallbacks) {
    if (!seen.has(fb)) {
      chain.push(fb);
      seen.add(fb);
    }
  }

  return chain;
}
