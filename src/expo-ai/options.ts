import { Platform } from "react-native";
import type { TranslationMap } from "../i18n/types";

/**
 * Options shared by `createExpoAITranslationLoader` and `useExpoAITranslationLocales`.
 * Define them once and pass the same object to both.
 */
export interface ExpoAITranslationOptions {
  /** Locale of `baseTranslations`, e.g. `"en"`. */
  baseLocale: string;
  /** The translations every other language is generated from. */
  baseTranslations: TranslationMap;
  /**
   * Locales the on-device model may translate into, e.g. `["fr", "de", "ja"]`.
   * Exact tags: listing `"fr"` does not include `"fr-CA"`.
   */
  locales: readonly string[];
  /**
   * Locales your app ships its own translations for. They are always offered
   * and never sent to the model.
   */
  bundledLocales?: readonly string[];
  /**
   * The subset of `locales` that may be translated on Android. Android's model
   * can't report which languages it knows, so none are enabled by default.
   */
  androidLocales?: readonly string[];
  /**
   * On Android, download the on-device model when the user picks an AI
   * language while it isn't downloaded yet, then translate. Never on launch.
   * Defaults to true. Set it to false to offer AI languages only once the
   * model is ready (download it with `useExpoAITranslationModel`).
   */
  autoDownload?: boolean;
  /** Short description of the app, given to the model as context. */
  context?: string;
  /** Maximum number of strings per model request. Defaults to 30. */
  chunkSize?: number;
  /**
   * Keep translations in AsyncStorage (when it is installed), so each language
   * is translated once per version of `baseTranslations`. Defaults to true.
   */
  cache?: boolean;
  /** Deadline for one model request, in milliseconds. Defaults to 120 000. */
  timeoutMs?: number;
  /** Called after each model request with the number of strings handled so far. */
  onProgress?: (locale: string, done: number, total: number) => void;
}

/** Whether `locale` is one the on-device model may translate into here. @internal */
export function isAILocale(locale: string, options: ExpoAITranslationOptions): boolean {
  if (locale === options.baseLocale || options.bundledLocales?.includes(locale)) return false;
  if (!options.locales.includes(locale)) return false;
  return Platform.OS !== "android" || (options.androidLocales?.includes(locale) ?? false);
}
