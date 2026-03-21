import { useCallback, useMemo } from "react";
import { useDirection } from "../context/DirectionContext";
import { useI18nContext } from "../i18n/I18nProvider";
import { translate } from "../i18n/translate";
import { formatNumber as fmtNumber, formatDate as fmtDate } from "../i18n/formatting";
import type { Direction } from "../types";

const NOOP_SET_LOCALE = () => {};

export interface UseRTLReturn<TKeys extends string = string> {
  /** Current layout direction — always available */
  direction: Direction;
  /** Convenience boolean — true when direction is "rtl" */
  isRTL: boolean;
  /** Current locale — undefined if no RTLProvider */
  locale: string | undefined;
  /**
   * Change the active locale. Only works in uncontrolled mode (defaultLocale).
   * In controlled mode (locale prop), this is a no-op with a __DEV__ warning.
   */
  setLocale: (locale: string) => void;
  /**
   * Translation function. Returns the translated string for the given key.
   * Supports `{{var}}` interpolation and pluralization via `count` param.
   * If no RTLProvider is present, returns the key as-is.
   */
  t: (key: TKeys, params?: Record<string, string | number>) => string;
  /**
   * Locale-aware number formatter.
   * Falls back to default formatting if no RTLProvider.
   */
  formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string;
  /**
   * Locale-aware date formatter.
   * Falls back to default formatting if no RTLProvider.
   */
  formatDate: (value: Date, options?: Intl.DateTimeFormatOptions) => string;
  /**
   * True once the locale has been resolved (including async restore from storage).
   * False while waiting for persistLocale to load from AsyncStorage.
   */
  isLocaleReady: boolean;
  /**
   * True while async translations are being loaded via loadTranslations.
   */
  isLoadingTranslations: boolean;
}

/**
 * Central hook for expo-rtl. Provides direction, locale, translations, and formatting.
 *
 * Works in two modes:
 * - **UI-only** (under DirectionProvider): direction works, t() returns the key, formatters use default locale
 * - **Full i18n** (under RTLProvider): everything works — translations, locale-aware formatting, auto-direction
 *
 * @example
 * const { t, direction, locale, setLocale, formatNumber, formatDate } = useRTL();
 *
 * // Type-safe keys:
 * const { t } = useRTL<TranslationKeys<typeof translations>>();
 * t("settings.profile") // autocomplete
 */
export function useRTL<TKeys extends string = string>(): UseRTLReturn<TKeys> {
  const direction = useDirection();
  const i18n = useI18nContext();

  const locale = i18n?.locale;
  const fallbackChain = i18n?.fallbackChain ?? (locale ? [locale] : []);
  const translations = i18n?.translations;
  const setLocale = i18n?.setLocale ?? NOOP_SET_LOCALE;
  const isLocaleReady = i18n?.isLocaleReady ?? true;
  const isLoadingTranslations = i18n?.isLoadingTranslations ?? false;

  const t = useCallback(
    (key: string, params?: Record<string, string | number>) => {
      if (!translations || !locale) return key;
      return translate(key, fallbackChain, translations, params);
    },
    [fallbackChain, translations, locale]
  );

  const formatNumber = useCallback(
    (value: number, options?: Intl.NumberFormatOptions) => {
      return fmtNumber(value, locale ?? "en", options);
    },
    [locale]
  );

  const formatDate = useCallback(
    (value: Date, options?: Intl.DateTimeFormatOptions) => {
      return fmtDate(value, locale ?? "en", options);
    },
    [locale]
  );

  const isRTL = direction === "rtl";

  return useMemo(
    () => ({
      direction,
      isRTL,
      locale,
      setLocale,
      t: t as UseRTLReturn<TKeys>["t"],
      formatNumber,
      formatDate,
      isLocaleReady,
      isLoadingTranslations,
    }),
    [direction, isRTL, locale, setLocale, t, formatNumber, formatDate, isLocaleReady, isLoadingTranslations]
  );
}
