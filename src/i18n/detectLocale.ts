/**
 * Attempts to read the device locale from expo-localization.
 * Returns "en" if the package is not installed.
 */
export function detectDeviceLocale(): string {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require("expo-localization");
    // expo-localization v3+: getLocales() returns Locale[]
    if (typeof mod.getLocales === "function") {
      const locales = mod.getLocales();
      return locales?.[0]?.languageTag ?? "en";
    }
    // expo-localization v2: locale is a string
    if (typeof mod.locale === "string") {
      return mod.locale;
    }
    return "en";
  } catch {
    return "en";
  }
}
